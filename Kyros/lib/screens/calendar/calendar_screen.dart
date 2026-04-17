import 'package:flutter/material.dart';
import 'package:table_calendar/table_calendar.dart';

import 'package:supabase_flutter/supabase_flutter.dart';

class CalendarScreen extends StatefulWidget {
  final Function(bool visible)? onNavBarVisibilityChanged;

  const CalendarScreen({super.key, this.onNavBarVisibilityChanged});

  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  DateTime _focusedDay = DateTime.now();
  DateTime? _selectedDay;
  CalendarFormat _calendarFormat = CalendarFormat.week;
  
  String? _selectedBranchId;
  bool _isFilterExpanded = false;
  List<Map<String, dynamic>> _branches = [];
  List<Map<String, dynamic>> _appointments = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _selectedDay = _focusedDay;
    _loadBranches();
    // Ensure nav bar is visible initially for week view
    WidgetsBinding.instance.addPostFrameCallback((_) {
       widget.onNavBarVisibilityChanged?.call(true);
    });
  }

  Future<void> _loadBranches() async {
    try {
      final data = await Supabase.instance.client
          .from('branches')
          .select('id, name')
          .order('name', ascending: true);
      
      if (mounted) {
        setState(() {
          _branches = List<Map<String, dynamic>>.from(data);
          if (_branches.isNotEmpty) {
            _selectedBranchId = _branches.first['id'];
            _loadAppointments();
          } else {
            _isLoading = false;
          }
        });
      }
    } catch (e) {
      debugPrint('Error loading branches: $e');
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _loadAppointments() async {
    if (_selectedDay == null) return;
    
    setState(() => _isLoading = true);
    
    try {
      final startOfDay = DateTime(_selectedDay!.year, _selectedDay!.month, _selectedDay!.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));

      final startUtc = startOfDay.toUtc().toIso8601String();
      final endUtc = endOfDay.toUtc().toIso8601String();

      var query = Supabase.instance.client
          .from('appointments')
          .select('*, employees(first_name, last_name), services(name, price, duration_minutes)');
      
      if (_selectedBranchId != null && _selectedBranchId != 'all') {
        query = query.eq('branch_id', _selectedBranchId!);
      }

      final data = await query
          .gte('start_time', startUtc)
          .lt('start_time', endUtc)
          .order('start_time', ascending: true);

      final now = DateTime.now().toUtc();
      final List<Map<String, dynamic>> appointments = List<Map<String, dynamic>>.from(data);

      // Auto-cancel expired appointments client-side
      // (complements the hourly cron job — handles instantly without waiting)
      final List<String> toCancel = [];
      for (final apt in appointments) {
        final status = apt['status'] ?? '';
        if (status == 'pending' || status == 'confirmed') {
          final endTimeStr = apt['end_time'];
          if (endTimeStr != null) {
            final endTime = DateTime.parse(endTimeStr);
            if (endTime.isBefore(now)) {
              toCancel.add(apt['id']);
              apt['status'] = 'cancelled'; // update local copy for immediate UI update
            }
          }
        }
      }

      // Persist cancellations to DB in background
      if (toCancel.isNotEmpty) {
        Supabase.instance.client
            .from('appointments')
            .update({'status': 'cancelled'})
            .inFilter('id', toCancel)
            .then((_) => debugPrint('[Calendar] Auto-cancelled ${toCancel.length} expired appointments'))
            .catchError((e) => debugPrint('[Calendar] Auto-cancel error: $e'));
      }

      if (mounted) {
        setState(() {
          _appointments = appointments;
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading appointments: $e');
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _showAppointmentDetails(Map<String, dynamic> apt) {
    final startTime = DateTime.parse(apt['start_time']).toLocal();
    final endTime = startTime.add(Duration(minutes: apt['services']?['duration_minutes'] ?? 30));
    final serviceName = apt['services']?['name'] ?? 'Servicio';
    final servicePrice = apt['services']?['price'] ?? 0;
    final serviceDuration = apt['services']?['duration_minutes'] ?? 0;
    final employeeName = apt['employees'] != null 
        ? '${apt['employees']['first_name']} ${apt['employees']['last_name']}' 
        : 'Sin asignar';
    final status = (apt['status'] == 'completed' || apt['status'] == 'completado')
        ? 'Completada'
        : (apt['status'] == 'confirmed' ? 'Confirmada' : (apt['status'] == 'cancelled' ? 'Cancelada' : (apt['status'] == 'in_process' ? 'En proceso' : 'Pendiente')));
    final statusColor = (apt['status'] == 'completed' || apt['status'] == 'completado') 
        ? const Color(0xFF10B981) // Green for completed
        : (apt['status'] == 'cancelled' ? const Color(0xFFEF4444) : (apt['status'] == 'in_process' ? Colors.purple : const Color(0xFFF59E0B))); // Orange for pending/confirmed
    
    final bool isCancelled = apt['status'] == 'cancelled';
    
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final Color cardBg = isDark ? const Color(0xFF2C2C2C) : const Color(0xFFF5F7FA);
    final Color textColor = isDark ? Colors.white : Colors.black87;
    final Color labelColor = const Color(0xFF3B82F6); // Blue from web screenshot

    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        backgroundColor: Theme.of(context).cardColor,
        child: Container(
          width: MediaQuery.of(context).size.width * 0.9,
          constraints: const BoxConstraints(maxWidth: 400),
          padding: const EdgeInsets.all(20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header with X
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Detalles de la Cita',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close, size: 20),
                      onPressed: () => Navigator.pop(context),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                // Status Badge
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusColor.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    status,
                    style: TextStyle(color: statusColor, fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                ),
                const SizedBox(height: 20),
                
                // CLIENTE Section
                _buildWebDetailHeader('CLIENTE', labelColor),
                _buildWebInfoCard(
                  cardBg, 
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 18,
                        backgroundColor: Colors.yellow.shade700,
                        child: Text(
                          _getInitials(apt['client_name'] ?? 'Cliente'),
                          style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.black, fontSize: 13),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Text(
                        apt['client_name'] ?? 'Cliente',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500, color: textColor),
                      ),
                    ],
                  )
                ),

                const SizedBox(height: 16),
                // SERVICE & PROFESSIONAL Row
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildWebDetailHeader('SERVICIO', labelColor),
                          _buildWebInfoCard(
                            cardBg,
                            Row(
                              children: [
                                Icon(Icons.cut, size: 18, color: labelColor.withOpacity(0.7)),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(serviceName, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor)),
                                      RichText(
                                        text: TextSpan(
                                          style: const TextStyle(fontSize: 11),
                                          children: [
                                            TextSpan(text: 'Costo: ', style: TextStyle(color: labelColor)),
                                            TextSpan(text: '\$$servicePrice', style: TextStyle(color: textColor)),
                                          ],
                                        ),
                                      ),
                                      RichText(
                                        text: TextSpan(
                                          style: const TextStyle(fontSize: 11),
                                          children: [
                                            TextSpan(text: 'Tiempo: ', style: TextStyle(color: labelColor)),
                                            TextSpan(text: '$serviceDuration min', style: TextStyle(color: textColor)),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildWebDetailHeader('PROFESIONAL', labelColor),
                          _buildWebInfoCard(
                            cardBg,
                            Row(
                              children: [
                                Icon(Icons.business_center, size: 18, color: labelColor),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(employeeName, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor)),
                                      const Text('Kyros', style: TextStyle(fontSize: 11, color: Colors.grey)),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 16),
                // DATE & TIME
                _buildWebDetailHeader('FECHA Y HORA', labelColor),
                _buildWebInfoCard(
                  cardBg,
                  Column(
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.calendar_today, size: 18, color: Colors.blue),
                          const SizedBox(width: 10),
                          Text(
                            _formatDetailDate(_selectedDay!), 
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          const Icon(Icons.access_time, size: 18, color: Colors.blue),
                          const SizedBox(width: 10),
                          Text(
                            '${startTime.hour}:${startTime.minute.toString().padLeft(2, '0')} - ${endTime.hour}:${endTime.minute.toString().padLeft(2, '0')}',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 18),
                // NOTES
                _buildWebDetailHeader('NOTAS DEL SERVICIO', labelColor),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(10),
                  ),
                    child: Text(
                      apt['notes'] == null || apt['notes'].isEmpty 
                          ? 'Sin notas registradas para esta cita.' 
                          : apt['notes'],
                      style: TextStyle(
                        color: textColor.withOpacity(0.7), 
                        fontSize: 12,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                ),
                const SizedBox(height: 24),
                
                // SOLID CANCEL BUTTON (Only show if not cancelled)
                if (!isCancelled)
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFEF4444), // Solid red
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      onPressed: () {
                        Navigator.pop(context);
                        _confirmCancelAppointment(apt);
                      },
                      icon: const Icon(Icons.event_busy, size: 18),
                      label: const Text('Cancelar Cita', style: TextStyle(fontWeight: FontWeight.bold)),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _formatDetailDate(DateTime date) {
    const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const months = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    
    return '${weekdays[date.weekday - 1]}, ${date.day} ${months[date.month - 1]}';
  }

  String _getInitials(String name) {
    if (name.isEmpty) return "C";
    List<String> names = name.trim().split(" ");
    if (names.length > 1) {
      return (names[0][0] + names[1][0]).toUpperCase();
    }
    return names[0][0].toUpperCase();
  }

  Widget _buildWebDetailHeader(String title, Color color) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6, left: 2),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: color,
          letterSpacing: 0.5,
        ),
      ),
    );
  }

  Widget _buildWebInfoCard(Color backgroundColor, Widget child) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(10),
      ),
      child: child,
    );
  }

  Future<void> _confirmCancelAppointment(Map<String, dynamic> apt) async {
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final Color textColor = isDark ? Colors.white : const Color(0xFF1E293B);
    final String clientName = apt['client_name'] ?? 'el cliente';

    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        backgroundColor: Theme.of(context).cardColor,
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Warning Icon (Matches web style)
              Container(
                width: 70,
                height: 70,
                decoration: const BoxDecoration(
                  color: Color(0xFFFEE2E2), // Very light red
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.warning_amber_rounded,
                  color: Color(0xFFEF4444), // Red 500
                  size: 40,
                ),
              ),
              const SizedBox(height: 24),
              // Title
              Text(
                '¿Estás seguro?',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                  color: textColor,
                ),
              ),
              const SizedBox(height: 16),
              // Description
              RichText(
                textAlign: TextAlign.center,
                text: TextSpan(
                  style: TextStyle(
                    fontSize: 14,
                    color: Colors.grey.shade600,
                    height: 1.5,
                  ),
                  children: [
                    const TextSpan(text: 'Estás a punto de cancelar la cita de '),
                    TextSpan(
                      text: clientName,
                      style: TextStyle(fontWeight: FontWeight.bold, color: textColor),
                    ),
                    const TextSpan(text: '. Esta acción no se puede deshacer.'),
                  ],
                ),
              ),
              const SizedBox(height: 32),
              // Buttons Row
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.pop(context, false),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: isDark ? Colors.grey.shade800 : const Color(0xFFF1F5F9),
                        foregroundColor: isDark ? Colors.white70 : const Color(0xFF64748B),
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text('Volver', style: TextStyle(fontWeight: FontWeight.bold)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.pop(context, true),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFEF4444), // Red 500
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text('Si, cancelar cita', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );

    if (confirm == true) {
      try {
        await Supabase.instance.client
            .from('appointments')
            .update({'status': 'cancelled'})
            .eq('id', apt['id']);
        
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Cita cancelada')),
        );
        _loadAppointments();
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cancelar: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                child: Column(
                  children: [
                    Container(
                      margin: const EdgeInsets.all(16.0),
                      padding: const EdgeInsets.only(bottom: 8.0),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(24.0),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.05),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: TableCalendar(
                        locale: 'es_ES',
                        firstDay: DateTime.utc(2020, 10, 16),
                        lastDay: DateTime.utc(2030, 3, 14),
                        focusedDay: _focusedDay,
                        calendarFormat: _calendarFormat,
                        rowHeight: 42,
                        availableGestures: AvailableGestures.horizontalSwipe,
                        availableCalendarFormats: const {
                          CalendarFormat.month: 'Mes',
                          CalendarFormat.week: 'Semana',
                        },
                        onFormatChanged: (format) {
                          setState(() {
                            _calendarFormat = format;
                          });
                          widget.onNavBarVisibilityChanged?.call(format != CalendarFormat.month);
                        },
                        startingDayOfWeek: StartingDayOfWeek.monday,
                        headerStyle: const HeaderStyle(
                          titleCentered: true,
                          formatButtonVisible: true,
                          titleTextStyle: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        ),
                        calendarStyle: CalendarStyle(
                          selectedDecoration: BoxDecoration(
                            color: const Color(0xFF3B82F6),
                            shape: BoxShape.circle,
                          ),
                          todayDecoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: const Color(0xFF3B82F6), width: 1.5),
                            color: Colors.transparent,
                          ),
                          todayTextStyle: const TextStyle(
                            color: Color(0xFF3B82F6),
                            fontWeight: FontWeight.bold,
                          ),
                          selectedTextStyle: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        selectedDayPredicate: (day) {
                          return isSameDay(_selectedDay, day);
                        },
                        onDaySelected: (selectedDay, focusedDay) {
                          if (!isSameDay(_selectedDay, selectedDay)) {
                            setState(() {
                              _selectedDay = selectedDay;
                              _focusedDay = focusedDay;
                            });
                            _loadAppointments();
                          }
                        },
                      ),
                    ),
                    
                    // Branch Filter Section (Redesigned v2: Collapsible Minimalist Row)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InkWell(
                            onTap: () => setState(() => _isFilterExpanded = !_isFilterExpanded),
                            borderRadius: BorderRadius.circular(8),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                              child: Row(
                                children: [
                                  Icon(Icons.tune, size: 16, color: Theme.of(context).colorScheme.primary),
                                  const SizedBox(width: 8),
                                  const Text(
                                    'Filtrar Sucursal',
                                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
                                  ),
                                  const Spacer(),
                                  Icon(
                                    _isFilterExpanded ? Icons.expand_less : Icons.expand_more,
                                    size: 18,
                                    color: Colors.grey,
                                  ),
                                ],
                              ),
                            ),
                          ),
                          if (_isFilterExpanded)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: SizedBox(
                                height: 40,
                                child: ListView(
                                  scrollDirection: Axis.horizontal,
                                  children: [
                                    _buildFilterChip(
                                      label: 'Todas',
                                      isSelected: _selectedBranchId == 'all' || _selectedBranchId == null,
                                      onSelected: () {
                                        setState(() => _selectedBranchId = 'all');
                                        _loadAppointments();
                                      },
                                    ),
                                    ..._branches.map((branch) => _buildFilterChip(
                                      label: branch['name'],
                                      isSelected: _selectedBranchId == branch['id'],
                                      onSelected: () {
                                        setState(() => _selectedBranchId = branch['id']);
                                        _loadAppointments();
                                      },
                                    )),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    
                    const SizedBox(height: 16),
                    // Appointments List
                    _isLoading
                        ? const Padding(
                            padding: EdgeInsets.only(top: 100),
                            child: CircularProgressIndicator(),
                          )
                        : _appointments.isEmpty
                            ? const Padding(
                                padding: EdgeInsets.only(top: 100),
                                child: Column(
                                  children: [
                                    Icon(Icons.event_note, size: 64, color: Colors.grey),
                                    SizedBox(height: 16),
                                    Text('Sin citas para este día', style: TextStyle(color: Colors.grey, fontSize: 16)),
                                  ],
                                ),
                              )
                            : ListView.builder(
                                shrinkWrap: true,
                                physics: const NeverScrollableScrollPhysics(),
                                padding: const EdgeInsets.symmetric(horizontal: 16),
                                itemCount: _appointments.length,
                                itemBuilder: (context, index) {
                                  final apt = _appointments[index];
                                  final startTime = DateTime.parse(apt['start_time']).toLocal();
                                  final serviceName = apt['services']?['name'] ?? 'Servicio';
                                  final empName = apt['employees'] != null 
                                      ? '${apt['employees']['first_name']} ${apt['employees']['last_name']}' 
                                      : 'Sin asignar';
                                  
                                  final status = apt['status'];
                                  final Color barColor = (status == 'completed' || status == 'completado') 
                                      ? const Color(0xFF10B981) // Verde - Completada
                                      : (status == 'confirmed' 
                                          ? const Color(0xFFF97316) // Naranja - Confirmada
                                          : (status == 'cancelled' 
                                              ? const Color(0xFFEF4444) // Rojo - Cancelada
                                              : const Color(0xFF6B7280))); // Gris - Pendiente
                                  
                                  final Color badgeColor = (status == 'completed' || status == 'completado')
                                      ? const Color(0xFF10B981) // Verde - Completada
                                      : (status == 'confirmed' 
                                          ? const Color(0xFFF97316) // Naranja - Confirmada
                                          : (status == 'cancelled' 
                                              ? const Color(0xFFEF4444) // Rojo - Cancelada
                                              : const Color(0xFF6B7280))); // Gris - Pendiente
                                  
                                  final String statusLabel = (status == 'completed' || status == 'completado') 
                                      ? 'Completada' 
                                      : (status == 'confirmed' ? 'Confirmada' : (status == 'cancelled' ? 'Cancelada' : 'Pendiente'));
                                  
                                  final bool isDark = Theme.of(context).brightness == Brightness.dark;

                                  return Card(
                                    margin: const EdgeInsets.only(bottom: 12),
                                    elevation: 0,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(12),
                                      side: BorderSide(color: Colors.grey.withOpacity(0.1)),
                                    ),
                                    child: IntrinsicHeight(
                                      child: Row(
                                        children: [
                                          // Vertical Status Bar
                                          Container(
                                            width: 4,
                                            decoration: BoxDecoration(
                                              color: barColor,
                                              borderRadius: const BorderRadius.only(
                                                topLeft: Radius.circular(12),
                                                bottomLeft: Radius.circular(12),
                                              ),
                                            ),
                                          ),
                                          Expanded(
                                            child: InkWell(
                                              onTap: () => _showAppointmentDetails(apt),
                                              borderRadius: const BorderRadius.only(
                                                topRight: Radius.circular(12),
                                                bottomRight: Radius.circular(12),
                                              ),
                                              child: Padding(
                                                padding: const EdgeInsets.all(16),
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Row(
                                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                                      children: [
                                                        // Time with clock icon
                                                        Row(
                                                          children: [
                                                            Icon(Icons.access_time, size: 16, color: barColor),
                                                            const SizedBox(width: 8),
                                                            Text(
                                                              '${startTime.hour}:${startTime.minute.toString().padLeft(2, '0')}',
                                                              style: TextStyle(
                                                                fontWeight: FontWeight.bold,
                                                                fontSize: 14,
                                                                color: isDark ? Colors.white : Colors.black87,
                                                              ),
                                                            ),
                                                          ],
                                                        ),
                                                        // Status Badge
                                                        Container(
                                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                                          decoration: BoxDecoration(
                                                            color: badgeColor.withOpacity(0.1),
                                                            borderRadius: BorderRadius.circular(6),
                                                          ),
                                                          child: Text(
                                                            statusLabel,
                                                            style: TextStyle(
                                                              color: badgeColor,
                                                              fontSize: 10,
                                                              fontWeight: FontWeight.bold,
                                                            ),
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                    const SizedBox(height: 8),
                                                    Text(
                                                      apt['client_name'] ?? 'Cliente',
                                                      style: TextStyle(
                                                        fontWeight: FontWeight.bold,
                                                        fontSize: 16,
                                                        // Tachado si está cancelada — igual que la web
                                                        decoration: status == 'cancelled' ? TextDecoration.lineThrough : null,
                                                        decorationColor: Colors.grey,
                                                        color: status == 'cancelled'
                                                            ? Colors.grey
                                                            : (isDark ? Colors.white : Colors.black87),
                                                      ),
                                                    ),
                                                    const SizedBox(height: 4),
                                                    Text(
                                                      '$serviceName • $empName',
                                                      style: TextStyle(
                                                        color: Colors.grey,
                                                        fontSize: 13,
                                                        // Tachado si está cancelada — igual que la web
                                                        decoration: status == 'cancelled' ? TextDecoration.lineThrough : null,
                                                        decorationColor: Colors.grey,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                },
                              ),
                    const SizedBox(height: 80), // Space for FAB
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip({required String label, required bool isSelected, required VoidCallback onSelected}) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label, style: TextStyle(fontSize: 13, fontWeight: isSelected ? FontWeight.bold : FontWeight.normal)),
        selected: isSelected,
        onSelected: (val) => onSelected(),
        backgroundColor: Colors.transparent,
        selectedColor: Theme.of(context).colorScheme.primaryContainer,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: isSelected ? Theme.of(context).colorScheme.primary : Colors.grey.withOpacity(0.3)),
        ),
        showCheckmark: false,
      ),
    );
  }
}
