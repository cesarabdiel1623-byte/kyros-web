import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:intl/intl.dart';
import 'package:kyros/screens/ai_chat/ai_chat_modal.dart';
import 'package:shared_preferences/shared_preferences.dart';

class StatisticsScreen extends StatefulWidget {
  final bool isBranchUser;
  final String branchId;

  const StatisticsScreen({
    super.key,
    required this.isBranchUser,
    required this.branchId,
  });

  @override
  State<StatisticsScreen> createState() => _StatisticsScreenState();
}

class _StatisticsScreenState extends State<StatisticsScreen> {
  final _supabase = Supabase.instance.client;
  bool _loading = true;
  String _selectedBranchId = 'all';
  String _viewMode = 'day'; // day, week, month
  DateTime _currentDate = DateTime.now();
  
  List<Map<String, dynamic>> _branches = [];
  bool _isAdvancedPlan = false;
  String _ownerId = ''; // For branch users: owner's user_id (matching web's queryUserId)
  Map<String, dynamic> _stats = {
    'totalRevenue': 0.0,
    'totalAppointments': 0,
    'completedAppointments': 0,
    'uniqueClients': 0,
    'statusDistribution': {'pending': 0, 'completed': 0, 'cancelled': 0},
    'revenueData': <double>[],
    'revenueLabels': <String>[],
    'topServices': <Map<String, dynamic>>[],
    'employeePerf': <Map<String, dynamic>>[],
  };

  @override
  void initState() {
    super.initState();
    _selectedBranchId = widget.isBranchUser ? widget.branchId : 'all';
    _loadOwnerIdThenData();
    _checkSubscriptionPlan();
  }

  @override
  void didUpdateWidget(StatisticsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Reload when branch user status or branchId changes (MainScreen async update)
    if (widget.isBranchUser != oldWidget.isBranchUser ||
        widget.branchId != oldWidget.branchId) {
      _selectedBranchId = widget.isBranchUser ? widget.branchId : 'all';
      _ownerId = ''; // Reset so _loadOwnerIdThenData re-fetches
      _loadOwnerIdThenData();
    }
  }

  /// Load ownerId from SharedPreferences (set during login/splash),
  /// then start loading data. Matches web's queryUserId getter.
  Future<void> _loadOwnerIdThenData() async {
    if (widget.isBranchUser) {
      final prefs = await SharedPreferences.getInstance();
      _ownerId = prefs.getString('ownerId') ?? '';
      // Fallback: query user_profiles if prefs not set yet
      if (_ownerId.isEmpty) {
        try {
          final user = _supabase.auth.currentUser;
          if (user != null) {
            final profile = await _supabase
                .from('user_profiles')
                .select('owner_id')
                .eq('id', user.id)
                .maybeSingle();
            _ownerId = (profile?['owner_id'] ?? '').toString();
            if (_ownerId.isNotEmpty) {
              await prefs.setString('ownerId', _ownerId);
            }
          }
        } catch (_) {}
      }
    }
    await _loadInitialData();
  }

  Future<void> _checkSubscriptionPlan() async {
    final user = _supabase.auth.currentUser;
    if (user == null) return;
    try {
      final res = await _supabase.from('subscriptions').select('plans(code)').eq('user_id', user.id).maybeSingle();
      if (res != null && res['plans'] != null) {
        if (mounted) setState(() => _isAdvancedPlan = (res['plans']['code'] == 'regular' || res['plans']['code'] == 'pro'));
      }
    } catch (_) {}
  }

  Future<void> _loadInitialData() async {
    if (!widget.isBranchUser) {
      await _loadBranches();
    }
    await _loadAllStats();
  }

  Future<void> _loadBranches() async {
    final user = _supabase.auth.currentUser;
    if (user == null) return;
    
    final data = await _supabase
        .from('branches')
        .select('id, name')
        .eq('user_id', user.id);
    
    if (mounted) {
      setState(() {
        _branches = List<Map<String, dynamic>>.from(data);
      });
    }
  }

  Future<void> _loadAllStats() async {
    setState(() => _loading = true);
    try {
      await Future.wait([
        _fetchKPIs(),
        _fetchRevenueData(),
        _fetchDetailedStats(),
      ]);
    } catch (e) {
      debugPrint('Error loading stats: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// Returns the user_id to use for queries.
  /// For branch users: returns the owner's ID (appointments are under owner's user_id)
  /// For owners: returns their own ID
  /// Matches web's queryUserId getter (statistics.component.ts:69-74)
  String get _queryUserId {
    if (widget.isBranchUser && _ownerId.isNotEmpty) {
      return _ownerId;
    }
    return _supabase.auth.currentUser?.id ?? '';
  }

  Future<void> _fetchKPIs() async {
    var query = _supabase
        .from('appointments')
        .select('id, status, client_name, services(price)')
        .eq('user_id', _queryUserId);

    if (_selectedBranchId != 'all') {
      query = query.eq('branch_id', _selectedBranchId);
    }

    final data = await query;
    final appointments = List<Map<String, dynamic>>.from(data);

    double revenue = 0;
    int completedCount = 0;
    Set<String> clients = {};

    for (var apt in appointments) {
      if (apt['status'] == 'completed' || apt['status'] == 'completado') {
        completedCount++;
        revenue += (apt['services']?['price'] ?? 0).toDouble();
      }
      if (apt['client_name'] != null) {
        clients.add(apt['client_name'].toString().toLowerCase().trim());
      }
    }

    _stats['totalRevenue'] = revenue;
    _stats['totalAppointments'] = appointments.length;
    _stats['completedAppointments'] = completedCount;
    _stats['uniqueClients'] = clients.length;
    
    _stats['statusDistribution'] = {
      'pending': appointments.where((a) => a['status'] == 'pending' || a['status'] == 'confirmed').length,
      'completed': completedCount,
      'cancelled': appointments.where((a) => a['status'] == 'cancelled').length
    };
  }

  Future<void> _fetchRevenueData() async {
    final range = _getDateRange();
    var query = _supabase
        .from('appointments')
        .select('start_time, services(price)')
        .eq('user_id', _queryUserId)
        .inFilter('status', ['completed', 'completado'])
        .gte('start_time', range['start'].toIso8601String())
        .lte('start_time', range['end'].toIso8601String());

    if (_selectedBranchId != 'all') {
      query = query.eq('branch_id', _selectedBranchId);
    }

    final data = await query;
    final appointments = List<Map<String, dynamic>>.from(data);

    List<String> labels = range['labels'];
    List<double> values = List.filled(labels.length, 0.0);

    for (var apt in appointments) {
      final date = DateTime.parse(apt['start_time']).toLocal();
      final idx = range['groupFn'](date);
      if (idx >= 0 && idx < values.length) {
        values[idx] += (apt['services']?['price'] ?? 0).toDouble();
      }
    }

    if (mounted) {
      setState(() {
        _stats['revenueLabels'] = labels;
        _stats['revenueData'] = values;
      });
    }
  }

  Future<void> _fetchDetailedStats() async {
    var svcQuery = _supabase
        .from('appointments')
        .select('service_id, services(name, price)')
        .eq('user_id', _queryUserId)
        .inFilter('status', ['completed', 'completado']);

    if (_selectedBranchId != 'all') svcQuery = svcQuery.eq('branch_id', _selectedBranchId);
    
    final svcData = await svcQuery;
    Map<String, Map<String, dynamic>> serviceMap = {};
    for (var apt in svcData) {
      final id = apt['service_id']?.toString() ?? 'unknown';
      final name = apt['services']?['name'] ?? 'Sin servicio';
      final price = (apt['services']?['price'] ?? 0).toDouble();
      
      serviceMap.update(id, (val) {
        val['count']++;
        val['revenue'] += price;
        return val;
      }, ifAbsent: () => {'name': name, 'count': 1, 'revenue': price});
    }
    _stats['topServices'] = serviceMap.values.toList()..sort((a, b) => b['count'].compareTo(a['count']));

    var empQuery = _supabase
        .from('appointments')
        .select('employee_id, employees(first_name, last_name, branches(name)), services(price)')
        .eq('user_id', _queryUserId)
        .inFilter('status', ['completed', 'completado']);

    if (_selectedBranchId != 'all') empQuery = empQuery.eq('branch_id', _selectedBranchId);
    
    final empData = await empQuery;
    Map<String, Map<String, dynamic>> empMap = {};
    for (var apt in empData) {
      final id = apt['employee_id']?.toString() ?? 'unknown';
      if (id == 'unknown') continue;
      
      final name = '${apt['employees']?['first_name'] ?? ''} ${apt['employees']?['last_name'] ?? ''}'.trim();
      final branch = apt['employees']?['branches']?['name'] ?? 'Sin sucursal';
      final price = (apt['services']?['price'] ?? 0).toDouble();
      
      empMap.update(id, (val) {
        val['appointments']++;
        val['revenue'] += price;
        return val;
      }, ifAbsent: () => {'name': name, 'branch': branch, 'appointments': 1, 'revenue': price});
    }
    _stats['employeePerf'] = empMap.values.toList()..sort((a, b) => b['revenue'].compareTo(a['revenue']));
  }

  Map<String, dynamic> _getDateRange() {
    final d = _currentDate;
    if (_viewMode == 'day') {
      final start = DateTime(d.year, d.month, d.day);
      final end = DateTime(d.year, d.month, d.day, 23, 59, 59);
      return {
        'start': start,
        'end': end,
        'labels': List.generate(13, (i) => '${(i + 8).toString().padLeft(2, '0')}:00'),
        'groupFn': (DateTime dt) => dt.hour - 8,
      };
    } else if (_viewMode == 'week') {
      final start = d.subtract(Duration(days: d.weekday - 1));
      final end = start.add(const Duration(days: 6, hours: 23, minutes: 59));
      return {
        'start': DateTime(start.year, start.month, start.day),
        'end': end,
        'labels': ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
        'groupFn': (DateTime dt) => dt.weekday - 1,
      };
    } else {
      final start = DateTime(d.year, d.month, 1);
      final end = DateTime(d.year, d.month + 1, 0, 23, 59, 59);
      final weeks = (end.day / 7).ceil();
      return {
        'start': start,
        'end': end,
        'labels': List.generate(weeks, (i) => 'Sem ${i + 1}'),
        'groupFn': (DateTime dt) => (dt.day - 1) ~/ 7,
      };
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.bar_chart, color: Color(0xFF1976D2), size: 22),
            const SizedBox(width: 8),
            Text('Estadísticas', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 20, color: Theme.of(context).textTheme.bodyLarge?.color)),
          ],
        ),
        actions: [
          if (!widget.isBranchUser)
            Padding(
              padding: const EdgeInsets.only(right: 12.0),
              child: _buildBranchSelector(),
            ),
        ],
      ),
      body: _loading 
        ? const Center(child: CircularProgressIndicator())
        : RefreshIndicator(
            onRefresh: _loadAllStats,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                   _buildKPIsGrid(),
                   const SizedBox(height: 24),
                   _buildRevenueSection(),
                   const SizedBox(height: 24),
                   _buildDistributionSection(),
                   const SizedBox(height: 24),
                   _buildTopServicesSection(),
                   const SizedBox(height: 24),
                   _buildEmployeePerfSection(),
                   const SizedBox(height: 32),
                 ],
              ),
            ),
          ),
      floatingActionButton: _isAdvancedPlan ? FloatingActionButton(
        onPressed: () => showModalBottomSheet(
          context: context,
          isScrollControlled: true,
          backgroundColor: Colors.transparent,
          builder: (_) => const AiChatModal(),
        ),
        backgroundColor: const Color(0xFF3B82F6),
        child: const Icon(Icons.auto_awesome, color: Colors.white),
      ) : null,
    );
  }

  Widget _buildBranchSelector() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        border: Border.all(color: Colors.grey.withOpacity(0.3)),
        borderRadius: BorderRadius.circular(8),
      ),
      child: DropdownButton<String>(
        value: _selectedBranchId,
        isDense: true,
        underline: const SizedBox(),
        icon: const Icon(Icons.keyboard_arrow_down, size: 14),
        style: TextStyle(fontSize: 11, color: Theme.of(context).textTheme.bodyMedium?.color),
        onChanged: (val) {
          if (val != null) {
            setState(() => _selectedBranchId = val);
            _loadAllStats();
          }
        },
        items: [
          const DropdownMenuItem(value: 'all', child: Text('Todas', style: TextStyle(fontSize: 11))),
          ..._branches.map((b) => DropdownMenuItem(
            value: b['id'].toString(),
            child: Text(b['name'], style: const TextStyle(fontSize: 11)),
          )),
        ],
      ),
    );
  }

  Widget _buildKPIsGrid() {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 1.35,
      children: [
        _buildKPICard(
          label: 'Ingresos Totales',
          value: '\$${NumberFormat('#,##0.00').format(_stats['totalRevenue'])}',
          icon: Icons.attach_money,
          color: const Color(0xFF10B981),
          subtext: 'De citas completadas'
        ),
        _buildKPICard(
          label: 'Total de Citas',
          value: _stats['totalAppointments'].toString(),
          icon: Icons.event_note,
          color: const Color(0xFF3B82F6),
          subtext: 'Todas las registradas'
        ),
        _buildKPICard(
          label: 'Completadas',
          value: _stats['completedAppointments'].toString(),
          icon: Icons.check_circle,
          color: const Color(0xFF8B5CF6),
          subtext: '${_stats['totalAppointments'] > 0 ? ((_stats['completedAppointments'] / _stats['totalAppointments']) * 100).round() : 0}% del total'
        ),
        _buildKPICard(
          label: 'Clientes Únicos',
          value: _stats['uniqueClients'].toString(),
          icon: Icons.people,
          color: const Color(0xFFF59E0B),
          subtext: 'Clientes atendidos'
        ),
      ],
    );
  }

  Widget _buildKPICard({required String label, required String value, required IconData icon, required Color color, required String subtext}) {
    return Container(
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.grey.withOpacity(0.15), width: 1),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 12, offset: const Offset(0, 4))
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(15),
        child: Container(
          decoration: BoxDecoration(
            border: Border(left: BorderSide(color: color, width: 4)),
          ),
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 26,
                    height: 26,
                    decoration: BoxDecoration(
                      color: color.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(7),
                    ),
                    child: Icon(icon, color: color, size: 14),
                  ),
                  const SizedBox(width: 7),
                  Expanded(
                    child: Text(label, style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600, fontWeight: FontWeight.w600), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold), maxLines: 1, overflow: TextOverflow.ellipsis),
              const SizedBox(height: 4),
              Text(subtext, style: TextStyle(fontSize: 9.5, color: Colors.grey.shade500), maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRevenueSection() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final List<double> revData = (_stats['revenueData'] as List).cast<double>();
    final double maxRev = revData.isEmpty ? 0 : revData.reduce((a, b) => a > b ? a : b);
    final double maxY = maxRev * 1.2 < 1500 ? 1500 : maxRev * 1.2;
    final double interval = (maxY / 5) > 0 ? (maxY / 5) : 300;
    
    return _buildSectionContainer(
      title: 'Ingresos',
      icon: Icons.attach_money,
      iconColor: const Color(0xFF10B981),
      child: Column(
        children: [
          Row(
             mainAxisAlignment: MainAxisAlignment.end,
             children: [_buildViewModeToggle()],
          ),
          const SizedBox(height: 12),
          _buildDateNavigator(),
          const SizedBox(height: 30),
          SizedBox(
            height: 220,
            child: BarChart(
              BarChartData(
                alignment: BarChartAlignment.spaceAround,
                maxY: maxY,
                barTouchData: BarTouchData(enabled: true),
                titlesData: FlTitlesData(
                  show: true,
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      getTitlesWidget: (val, meta) {
                        final idx = val.toInt();
                        if (idx < 0 || idx >= _stats['revenueLabels'].length) return const SizedBox();
                        // Show all labels as requested
                        return Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Text(_stats['revenueLabels'][idx], style: const TextStyle(fontSize: 7.5, color: Colors.grey, fontWeight: FontWeight.w500)),
                        );
                      },
                      reservedSize: 24,
                    ),
                  ),
                  leftTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 35,
                      interval: interval,
                      getTitlesWidget: (val, meta) {
                        return Text(
                          '\$${val >= 1000 ? NumberFormat.compact().format(val) : val.toStringAsFixed(val < 1 ? 1 : 0)}',
                          style: const TextStyle(fontSize: 9, color: Colors.grey),
                        );
                      },
                    ),
                  ),
                  topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                  rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                ),
                gridData: FlGridData(
                  show: true, 
                  drawVerticalLine: false, 
                  horizontalInterval: interval,
                  getDrawingHorizontalLine: (val) => FlLine(
                    color: isDark ? Colors.white10 : Colors.black.withOpacity(0.05), 
                    strokeWidth: 1
                  )
                ),
                borderData: FlBorderData(show: false),
                barGroups: List.generate(_stats['revenueData'].length, (i) => BarChartGroupData(
                  x: i,
                  barRods: [
                    BarChartRodData(
                      toY: _stats['revenueData'][i],
                      color: const Color(0xFF1976D2),
                      width: 10,
                      borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                    )
                  ],
                )),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildViewModeToggle() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.grey.withOpacity(0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: ['day', 'week', 'month'].map((m) {
          final isSelected = _viewMode == m;
          return GestureDetector(
            onTap: () {
              setState(() => _viewMode = m);
              _fetchRevenueData();
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: isSelected ? const Color(0xFF1976D2) : Colors.transparent,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                m == 'day' ? 'Día' : (m == 'week' ? 'Semana' : 'Mes'),
                style: TextStyle(color: isSelected ? Colors.white : Colors.grey, fontSize: 11, fontWeight: FontWeight.bold),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildDateNavigator() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final borderColor = isDark ? Colors.white10 : Colors.grey.shade300;
    
    return Center(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _buildNavBtn(Icons.chevron_left, () => _navigateDate(-1), borderColor),
          const SizedBox(width: 16),
          Text(
            _formatFullDate(_currentDate),
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
          const SizedBox(width: 16),
          _buildNavBtn(Icons.chevron_right, () => _navigateDate(1), borderColor),
        ],
      ),
    );
  }

  Widget _buildNavBtn(IconData icon, VoidCallback onTap, Color borderColor) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.all(6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: borderColor),
        ),
        child: Icon(icon, size: 18),
      ),
    );
  }

  String _formatFullDate(DateTime date) {
    if (_viewMode == 'day') {
      final raw = DateFormat('EEEE, d MMMM y', 'es_ES').format(date);
      final parts = raw.split(' ');
      String result = '';
      for (int i = 0; i < parts.length; i++) {
        String p = parts[i];
        if (i == 0) p = p[0].toUpperCase() + p.substring(1);
        if (p == 'de') p = 'De';
        else if (i > 0 && p.length > 2 && p != '2026') p = p[0].toUpperCase() + p.substring(1);
        result += (result.isEmpty ? '' : ' ') + p;
      }
      return result;
    }
    if (_viewMode == 'week') {
      final start = date.subtract(Duration(days: date.weekday - 1));
      final end = start.add(const Duration(days: 6));
      return '${start.day} - ${end.day} de ${DateFormat('MMMM', 'es_ES').format(start)}';
    }
    return DateFormat('MMMM yyyy', 'es_ES').format(date);
  }

  void _navigateDate(int dir) {
    setState(() {
      if (_viewMode == 'day') _currentDate = _currentDate.add(Duration(days: dir));
      else if (_viewMode == 'week') _currentDate = _currentDate.add(Duration(days: dir * 7));
      else _currentDate = DateTime(_currentDate.year, _currentDate.month + dir, 1);
    });
    _fetchRevenueData();
  }

  Widget _buildDistributionSection() {
    final dist = _stats['statusDistribution'] as Map<String, int>;
    final total = dist.values.isNotEmpty ? dist.values.reduce((a, b) => a + b) : 0;
    
    return _buildSectionContainer(
      title: 'Distribución de Citas',
      icon: Icons.pie_chart,
      iconColor: const Color(0xFF8B5CF6),
      child: Column(
        children: [
          SizedBox(
            height: 180,
            child: PieChart(
              PieChartData(
                sectionsSpace: 4,
                centerSpaceRadius: 55,
                startDegreeOffset: -90,
                sections: [
                  PieChartSectionData(value: dist['pending']?.toDouble() ?? 0, title: '', color: const Color(0xFFF59E0B), radius: 25),
                  PieChartSectionData(value: dist['completed']?.toDouble() ?? 0, title: '', color: const Color(0xFF10B981), radius: 25),
                  PieChartSectionData(value: dist['cancelled']?.toDouble() ?? 0, title: '', color: const Color(0xFFEF4444), radius: 25),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          // Horizontal simple legend
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _buildHorizontalLegendDot('Pendientes / Confirmadas', const Color(0xFFF59E0B)),
                const SizedBox(width: 12),
                _buildHorizontalLegendDot('Completadas', const Color(0xFF10B981)),
                const SizedBox(width: 12),
                _buildHorizontalLegendDot('Canceladas', const Color(0xFFEF4444)),
              ],
            ),
          ),
          const SizedBox(height: 24),
          // Detailed list
          _buildLegendItem('Pendientes / Confirmadas', const Color(0xFFF59E0B), dist['pending'] ?? 0, total),
          const SizedBox(height: 12),
          _buildLegendItem('Completadas', const Color(0xFF10B981), dist['completed'] ?? 0, total),
          const SizedBox(height: 12),
          _buildLegendItem('Canceladas', const Color(0xFFEF4444), dist['cancelled'] ?? 0, total),
        ],
      ),
    );
  }

  Widget _buildHorizontalLegendDot(String label, Color color) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
      ],
    );
  }

  Widget _buildLegendItem(String label, Color color, int count, int total) {
    return Row(
      children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 8),
        Expanded(child: Text(label, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w500))),
        Text('$count', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
      ],
    );
  }

  Widget _buildTopServicesSection() {
    final services = _stats['topServices'] as List<Map<String, dynamic>>;
    return _buildSectionContainer(
      title: 'Servicios Más Solicitados',
      icon: Icons.leaderboard,
      iconColor: const Color(0xFF3B82F6),
      child: services.isEmpty 
          ? Center(child: Padding(padding: const EdgeInsets.symmetric(vertical: 30), child: Column(children: [const Icon(Icons.auto_awesome, color: Colors.grey, size: 32), const SizedBox(height: 8), Text('Aún no hay servicios registrados', style: TextStyle(color: Colors.grey.shade400, fontSize: 13))])) )
          : ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: services.length > 5 ? 5 : services.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, index) {
                final s = services[index];
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(s['name'], style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                  subtitle: Text('${s['count']} citas', style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  trailing: Text('\$${s['revenue'].toStringAsFixed(0)}', style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF10B981))),
                );
              },
            ),
    );
  }

  Widget _buildEmployeePerfSection() {
    final employees = _stats['employeePerf'] as List<Map<String, dynamic>>;
    return _buildSectionContainer(
      title: 'Desempeño de Empleados',
      icon: Icons.emoji_events,
      iconColor: const Color(0xFFF59E0B),
      child: employees.isEmpty 
          ? Center(child: Padding(padding: const EdgeInsets.symmetric(vertical: 30), child: Column(children: [const Icon(Icons.people_outline, color: Colors.grey, size: 32), const SizedBox(height: 8), Text('Sin datos de empleados aún', style: TextStyle(color: Colors.grey.shade600, fontSize: 13, fontWeight: FontWeight.bold)), const SizedBox(height: 2), Text('Los datos aparecerán cuando se completen citas', style: TextStyle(color: Colors.grey.shade400, fontSize: 11))])) )
          : ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: employees.length > 5 ? 5 : employees.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, index) {
                final e = employees[index];
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: CircleAvatar(
                    backgroundColor: Colors.blue.shade50,
                    child: Text(e['name'][0], style: const TextStyle(color: Color(0xFF3B82F6), fontWeight: FontWeight.bold)),
                  ),
                  title: Text(e['name'], style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                  subtitle: Text(e['branch'], style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  trailing: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('\$${e['revenue'].toStringAsFixed(0)}', style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF10B981))),
                      Text('${e['appointments']} citas', style: const TextStyle(fontSize: 10, color: Colors.grey)),
                    ],
                  ),
                );
              },
            ),
    );
  }

  Widget _buildSectionContainer({required String title, required IconData icon, required Color iconColor, required Widget child}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.03), blurRadius: 20, offset: const Offset(0, 10))
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 20, color: iconColor),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ],
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}
