import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/models/branch.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;

class AddEditBranchScreen extends StatefulWidget {
  final Branch? branch;

  const AddEditBranchScreen({super.key, this.branch});

  @override
  State<AddEditBranchScreen> createState() => _AddEditBranchScreenState();
}

class _AddEditBranchScreenState extends State<AddEditBranchScreen> {
  int _currentStep = 1;
  final _formKeyInfo = GlobalKey<FormState>();
  final _formKeyLocation = GlobalKey<FormState>();
  final _formKeyAccess = GlobalKey<FormState>();
  
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _addressController = TextEditingController();
  
  // Access state
  bool _enableAccess = false;
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _showPassword = false;

  // Map State
  final MapController _mapController = MapController();
  LatLng _currentLocation = const LatLng(20.9676, -89.5926); // Default Merida
  bool _gettingLocation = false;

  // Schedule state
  late List<Map<String, dynamic>> _schedule;
  bool _isLoading = false;

  final Color _kyrosBlue = const Color(0xFF3B82F6);

  @override
  void initState() {
    super.initState();
    _initializeSchedule();
    if (widget.branch != null) {
      _nameController.text = widget.branch!.name;
      _phoneController.text = widget.branch!.phone ?? '';
      _addressController.text = widget.branch!.address;
      if (widget.branch!.latitude != null && widget.branch!.longitude != null) {
        _currentLocation = LatLng(widget.branch!.latitude!, widget.branch!.longitude!);
      }
      _loadSchedule(widget.branch!.schedule);
      
      // Load branch access info if exists
      _fetchBranchAccessInfo();
    } else {
      _getCurrentLocation();
    }
  }

  Future<void> _fetchBranchAccessInfo() async {
    try {
      final res = await Supabase.instance.client
          .from('branches')
          .select('branch_email')
          .eq('id', widget.branch!.id)
          .single();
      
      if (res['branch_email'] != null) {
        setState(() {
          _enableAccess = true;
          _emailController.text = res['branch_email'] as String;
        });
      }
    } catch (e) {
      debugPrint('Error fetching access info: $e');
    }
  }

  Future<void> _getCurrentLocation() async {
    setState(() => _gettingLocation = true);
    try {
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return;

      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) return;
      }

      final position = await Geolocator.getCurrentPosition();
      setState(() {
        _currentLocation = LatLng(position.latitude, position.longitude);
        _mapController.move(_currentLocation, 15);
      });
      
      if (_addressController.text.isEmpty) {
        _getAddressFromLatLng(_currentLocation);
      }
    } catch (e) {
      debugPrint('Error getting location: $e');
    } finally {
      setState(() => _gettingLocation = false);
    }
  }

  Future<void> _getAddressFromLatLng(LatLng point) async {
    try {
      final url = Uri.parse(
          'https://nominatim.openstreetmap.org/reverse?format=json&lat=${point.latitude}&lon=${point.longitude}&zoom=18&addressdetails=1');
      final response = await http.get(url, headers: {'User-Agent': 'KyrosApp/1.0'});
      
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final address = data['display_name'];
        if (address != null) {
          setState(() {
            _addressController.text = address;
          });
        }
      }
    } catch (_) {}
  }

  void _initializeSchedule() {
    final days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    _schedule = List.generate(7, (index) => {
      'day': days[index],
      'active': index < 6,
      'open': const TimeOfDay(hour: 9, minute: 0),
      'close': const TimeOfDay(hour: 20, minute: 0),
    });
  }

  void _loadSchedule(List<dynamic> savedSchedule) {
    for (var item in savedSchedule) {
      if (item is Map) {
        final dayIdx = item['day'];
        if (dayIdx is int && dayIdx >= 0 && dayIdx < 7) {
          _schedule[dayIdx]['active'] = item['active'] ?? false;
          if (item['open'] != null) _schedule[dayIdx]['open'] = _parseTime(item['open'].toString());
          if (item['close'] != null) _schedule[dayIdx]['close'] = _parseTime(item['close'].toString());
        }
      }
    }
  }

  TimeOfDay _parseTime(String timeStr) {
    final parts = timeStr.split(':');
    return TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]));
  }

  String _formatTime(TimeOfDay time) {
    return '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _addressController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _nextStep() {
    if (_currentStep == 1) {
      if (_formKeyInfo.currentState!.validate()) {
        setState(() => _currentStep = 2);
      }
    } else if (_currentStep == 2) {
      if (_formKeyLocation.currentState!.validate()) {
        setState(() => _currentStep = 3);
      }
    } else if (_currentStep == 3) {
      setState(() => _currentStep = 4);
    } else {
      _save();
    }
  }

  void _prevStep() {
    if (_currentStep > 1) {
      setState(() => _currentStep--);
    } else {
      Navigator.pop(context);
    }
  }

  Future<void> _save() async {
    if (_isLoading) return;

    if (_enableAccess) {
      if (!_formKeyAccess.currentState!.validate()) return;
    }

    setState(() => _isLoading = true);

    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) throw 'Usuario no autenticado';

      final scheduleForDb = _schedule.asMap().entries.map((entry) => {
        'day': entry.key,
        'active': entry.value['active'],
        'open': _formatTime(entry.value['open']),
        'close': _formatTime(entry.value['close']),
      }).toList();

      final data = {
        'user_id': user.id,
        'name': _nameController.text.trim(),
        'phone': _phoneController.text.trim(),
        'address': _addressController.text.trim(),
        'latitude': _currentLocation.latitude,
        'longitude': _currentLocation.longitude,
        'schedule': scheduleForDb,
        'branch_email': _enableAccess ? _emailController.text.trim() : null,
      };

      String branchId;
      if (widget.branch == null) {
        final res = await Supabase.instance.client.from('branches').insert(data).select('id').single();
        branchId = res['id'];
      } else {
        branchId = widget.branch!.id;
        await Supabase.instance.client.from('branches').update(data).eq('id', branchId);
      }

      // Handle access creation via Edge Function if enabled
      if (_enableAccess && (_passwordController.text.isNotEmpty || widget.branch == null)) {
         await Supabase.instance.client.functions.invoke('create-branch-user', body: {
            'email': _emailController.text.trim(),
            'password': _passwordController.text,
            'branch_id': branchId,
            'owner_id': user.id
         });
      }

      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: isDark ? const Color(0xFF151514) : const Color(0xFFF5F6FA),
      appBar: AppBar(
        title: Text(widget.branch == null ? 'Nueva Sucursal' : 'Editar Sucursal', 
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        elevation: 0,
        backgroundColor: isDark ? const Color(0xFF151514) : Colors.white,
        foregroundColor: isDark ? Colors.white : Colors.black,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: Column(
        children: [
          _buildStepper(),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: _buildStepContent(),
            ),
          ),
          _buildBottomButtons(),
        ],
      ),
    );
  }

  Widget _buildStepper() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 20),
      color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF151514) : Colors.white,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          _buildStepIcon(1, Icons.edit, 'Información'),
          _buildStepLine(1),
          _buildStepIcon(2, Icons.location_on, 'Ubicación'),
          _buildStepLine(2),
          _buildStepIcon(3, Icons.access_time, 'Horarios'),
          _buildStepLine(3),
          _buildStepIcon(4, Icons.vpn_key, 'Acceso'),
        ],
      ),
    );
  }

  Widget _buildStepIcon(int step, IconData icon, String label) {
    final bool isActive = _currentStep == step;
    final bool isDone = _currentStep > step;
    final Color color = isDone ? Colors.green : (isActive ? _kyrosBlue : Colors.grey);

    return Column(
      children: [
        Container(
          width: 36, height: 36,
          decoration: BoxDecoration(
            color: isDone ? Colors.green : (isActive ? _kyrosBlue : Colors.grey.withOpacity(0.2)),
            borderRadius: BorderRadius.circular(10),
            gradient: isDone ? null : (isActive ? LinearGradient(colors: [_kyrosBlue, _kyrosBlue.withOpacity(0.7)]) : null),
          ),
          child: Icon(isDone ? Icons.check : icon, color: (isActive || isDone) ? Colors.white : Colors.grey, size: 18),
        ),
        const SizedBox(height: 4),
        Text(label, style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: color)),
      ],
    );
  }

  Widget _buildStepLine(int afterStep) {
    return Container(
      width: 20, height: 2,
      color: Colors.grey.withOpacity(0.2),
    );
  }

  Widget _buildStepContent() {
    switch (_currentStep) {
      case 1: return _buildInfoStep();
      case 2: return _buildLocationStep();
      case 3: return _buildScheduleStep();
      case 4: return _buildAccessStep();
      default: return const SizedBox();
    }
  }

  Widget _buildWebStyleInput({
    required TextEditingController controller,
    required String hint,
    required IconData icon,
    bool isPassword = false,
    bool showPassword = false,
    VoidCallback? onTogglePassword,
    TextInputType type = TextInputType.text,
    String? Function(String?)? validator,
    Widget? suffix,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1E1E1C) : Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: isDark ? const Color(0xFF2A2A28) : const Color(0xFFE8E8E8)),
            boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.03), blurRadius: 4, offset: const Offset(0, 1))],
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              Icon(icon, color: Colors.grey, size: 20),
              const SizedBox(width: 12),
              Expanded(
                child: TextFormField(
                  controller: controller,
                  decoration: InputDecoration(
                    hintText: hint,
                    hintStyle: const TextStyle(color: Colors.grey, fontSize: 14),
                    border: InputBorder.none,
                    contentPadding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  obscureText: isPassword && !showPassword,
                  keyboardType: type,
                  validator: validator,
                  style: isDark ? const TextStyle(color: Colors.white) : const TextStyle(color: Colors.black),
                ),
              ),
              if (isPassword)
                IconButton(
                  icon: Icon(showPassword ? Icons.visibility_off : Icons.visibility, color: _kyrosBlue, size: 20),
                  onPressed: onTogglePassword,
                )
              else if (suffix != null)
                suffix,
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildInfoStep() {
    return Form(
      key: _formKeyInfo,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Información', style: TextStyle(color: _kyrosBlue, fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 20),
          _buildWebStyleInput(
            controller: _nameController,
            hint: 'Nombre de la Sucursal',
            icon: Icons.store,
            validator: (v) => v!.isEmpty ? 'Requerido' : null,
          ),
          const SizedBox(height: 16),
          _buildWebStyleInput(
            controller: _phoneController,
            hint: 'Teléfono',
            icon: Icons.phone,
            type: TextInputType.phone,
            validator: (v) => v!.isEmpty ? 'Requerido' : null,
          ),
        ],
      ),
    );
  }

  Widget _buildLocationStep() {
    return Form(
      key: _formKeyLocation,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Ubicación', style: TextStyle(color: _kyrosBlue, fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 20),
          _buildWebStyleInput(
            controller: _addressController,
            hint: 'Dirección',
            icon: Icons.place,
            validator: (v) => v!.isEmpty ? 'Requerido' : null,
            suffix: IconButton(
              icon: _gettingLocation 
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : Icon(Icons.my_location, color: _kyrosBlue, size: 22),
              onPressed: _getCurrentLocation,
            ),
          ),
          const SizedBox(height: 16),
          const Text('Toca en el mapa para ajustar:', style: TextStyle(color: Colors.grey, fontSize: 13)),
          const SizedBox(height: 12),
          Container(
            height: 250,
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(16)),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: FlutterMap(
                mapController: _mapController,
                options: MapOptions(
                  initialCenter: _currentLocation,
                  initialZoom: 15,
                  onTap: (tapPosition, point) {
                    setState(() => _currentLocation = point);
                    _getAddressFromLatLng(point);
                  },
                ),
                children: [
                  TileLayer(
                    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                    userAgentPackageName: 'com.kyros.app',
                  ),
                  MarkerLayer(markers: [
                    Marker(point: _currentLocation, width: 40, height: 40, child: Icon(Icons.location_on, color: _kyrosBlue, size: 40))
                  ]),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildScheduleStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Horarios', style: TextStyle(color: _kyrosBlue, fontWeight: FontWeight.w800, fontSize: 16)),
            TextButton.icon(
              onPressed: _copyMondaySchedule,
              icon: Icon(Icons.content_copy, size: 16, color: Colors.grey[600]),
              label: Text('Copiar Lunes a todo', style: TextStyle(color: Colors.grey[600], fontSize: 12)),
            ),
          ],
        ),
        const SizedBox(height: 12),
        ..._schedule.asMap().entries.map((entry) {
          final int idx = entry.key;
          final Map<String, dynamic> d = entry.value;
          final bool isOpen = d['active'] as bool;
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1E1E1C) : Colors.white,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF2A2A28) : const Color(0xFFF0F0F0)),
            ),
            child: Row(
              children: [
                Column(
                  children: [
                    Text(d['day'], style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 4),
                    Switch(
                      value: isOpen,
                      onChanged: (v) => setState(() => d['active'] = v),
                      activeColor: _kyrosBlue,
                    ),
                  ],
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: isOpen 
                    ? Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          _buildTimeBox(idx, true),
                          const Padding(padding: EdgeInsets.symmetric(horizontal: 8), child: Text('-', style: TextStyle(color: Colors.grey))),
                          _buildTimeBox(idx, false),
                        ],
                      )
                    : const Text('Cerrado', style: TextStyle(color: Colors.grey, fontStyle: FontStyle.italic), textAlign: TextAlign.right),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildTimeBox(int idx, bool open) {
    final TimeOfDay time = _schedule[idx][open ? 'open' : 'close'];
    return GestureDetector(
      onTap: () async {
        final p = await showTimePicker(
          context: context, 
          initialTime: time,
          builder: (context, child) {
            return MediaQuery(
              data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
              child: child!,
            );
          },
        );
        if (p != null) setState(() => _schedule[idx][open ? 'open' : 'close'] = p);
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(color: _kyrosBlue.withOpacity(0.1), borderRadius: BorderRadius.circular(10)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_formatTime(time), style: TextStyle(color: _kyrosBlue, fontWeight: FontWeight.bold, fontSize: 13)),
            const SizedBox(width: 4),
            Icon(Icons.access_time, color: _kyrosBlue.withOpacity(0.7), size: 14),
          ],
        ),
      ),
    );
  }

  Widget _buildAccessStep() {
    return Form(
      key: _formKeyAccess,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Acceso de Sucursal', style: TextStyle(color: _kyrosBlue, fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 8),
          const Text('Opcional: permite que un operador inicie sesión para ver solo esta sucursal.', style: TextStyle(color: Colors.grey, fontSize: 12)),
          const SizedBox(height: 20),
          GestureDetector(
            onTap: () => setState(() => _enableAccess = !_enableAccess),
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1E1E1C) : const Color(0xFFF5F6FA),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF2A2A28) : const Color(0xFFE8E8E8)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Habilitar inicio de sesión', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                        const SizedBox(height: 2),
                        const Text('El operador verá solo datos de esta sucursal', style: TextStyle(color: Colors.grey, fontSize: 12)),
                      ],
                    ),
                  ),
                  Switch(value: _enableAccess, onChanged: (v) => setState(() => _enableAccess = v), activeColor: _kyrosBlue),
                ],
              ),
            ),
          ),
          if (_enableAccess) ...[
            const SizedBox(height: 16),
            _buildWebStyleInput(
              controller: _emailController,
              hint: 'Correo de acceso',
              icon: Icons.email,
              type: TextInputType.emailAddress,
              validator: (v) => v!.isEmpty ? 'Requerido' : null,
            ),
            const SizedBox(height: 12),
            _buildWebStyleInput(
              controller: _passwordController,
              hint: widget.branch != null ? 'Nueva contraseña (opcional)' : 'Contraseña (mín. 6 caracteres)',
              icon: Icons.lock,
              isPassword: true,
              showPassword: _showPassword,
              onTogglePassword: () => setState(() => _showPassword = !_showPassword),
              validator: (v) {
                if (widget.branch == null && v!.isEmpty) return 'Requerido';
                if (v!.isNotEmpty && v.length < 6) return 'Mín. 6 caracteres';
                return null;
              },
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildBottomButtons() {
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    return Container(
      padding: EdgeInsets.only(left: 24, right: 24, top: 16, bottom: 16 + bottomPadding),
      decoration: BoxDecoration(
        color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF151514) : Colors.white,
        border: Border(top: BorderSide(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF2A2A28) : const Color(0xFFF0F0F0))),
      ),
      child: Row(
        children: [
          if (_currentStep > 1)
            Expanded(
              child: OutlinedButton(
                onPressed: _isLoading ? null : _prevStep,
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: const Text('Atrás', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          if (_currentStep > 1) const SizedBox(width: 12),
          Expanded(
            flex: 2,
            child: ElevatedButton(
              onPressed: _isLoading ? null : _nextStep,
              style: ElevatedButton.styleFrom(
                backgroundColor: _kyrosBlue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                elevation: 4,
                shadowColor: _kyrosBlue.withOpacity(0.4),
              ),
              child: _isLoading 
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                : Text(_currentStep == 4 ? (widget.branch == null ? 'Guardar' : 'Actualizar') : 'Siguiente', style: const TextStyle(fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
    );
  }

  void _copyMondaySchedule() {
    final mon = _schedule[0];
    setState(() {
      for (int i = 1; i < 7; i++) {
        _schedule[i]['active'] = mon['active'];
        _schedule[i]['open'] = mon['open'];
        _schedule[i]['close'] = mon['close'];
      }
    });
  }
}
