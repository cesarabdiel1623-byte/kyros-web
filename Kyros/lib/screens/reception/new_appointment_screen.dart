import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:intl/intl.dart';

class NewAppointmentScreen extends StatefulWidget {
  final Map<String, dynamic>? appointment;
  const NewAppointmentScreen({super.key, this.appointment});

  @override
  State<NewAppointmentScreen> createState() => _NewAppointmentScreenState();
}

class _NewAppointmentScreenState extends State<NewAppointmentScreen> {
  final _formKey = GlobalKey<FormState>();
  final _clientNameController = TextEditingController();
  final _clientPhoneController = TextEditingController(); // Added
  final _notesController = TextEditingController();
  
  DateTime _selectedDate = DateTime.now();
  TimeOfDay _selectedTime = TimeOfDay.now();
  String? _selectedBranchId;
  String? _selectedServiceId;
  String? _selectedEmployeeId;
  String _status = 'confirmed'; // Added status variable

  // Data lists
  List<Map<String, dynamic>> _branches = [];
  List<Map<String, dynamic>> _allServices = [];
  List<Map<String, dynamic>> _allEmployees = [];
  List<Map<String, dynamic>> _serviceBranches = [];
  
  // Filtered lists
  List<Map<String, dynamic>> _filteredServices = [];
  List<Map<String, dynamic>> _filteredEmployees = [];
  
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    try {
      final client = Supabase.instance.client;
      
      // Load Branches
      final branchesData = await client.from('branches').select('id, name, schedule').order('name', ascending: true);
      
      // Load Services
      final servicesData = await client.from('services').select('id, name, price, duration_minutes');
      
      // Load Service Branches (Many-to-Many)
      final serviceBranchesData = await client.from('service_branches').select('service_id, branch_id');
      
      // Load Employees with branch_id
      final employeesData = await client.from('employees').select('id, first_name, last_name, branch_id');

      if (mounted) {
        setState(() {
          _branches = List<Map<String, dynamic>>.from(branchesData);
          _allServices = List<Map<String, dynamic>>.from(servicesData);
          _serviceBranches = List<Map<String, dynamic>>.from(serviceBranchesData);
          _allEmployees = List<Map<String, dynamic>>.from(employeesData);
          
          if (_branches.isNotEmpty) {
            _selectedBranchId = _branches.first['id'];
            
            // If editing, override with existing data
            if (widget.appointment != null) {
              final apt = widget.appointment!;
              _selectedBranchId = apt['branch_id'];
              _selectedServiceId = apt['service_id'];
              _selectedEmployeeId = apt['employee_id'];
              _clientNameController.text = apt['client_name'] ?? '';
              _clientPhoneController.text = apt['client_phone'] ?? ''; // Initialize phone
              _notesController.text = apt['notes'] ?? '';
              // If it's a walk-in (id is null), default to 'in_process'. Otherwise use existing status or 'confirmed'
              if (apt['id'] == null) {
                _status = 'in_process';
              } else {
                _status = apt['status'] ?? 'confirmed';
              }
              
              if (apt['start_time'] != null) {
                 final startTime = DateTime.parse(apt['start_time']).toLocal();
                 _selectedDate = startTime;
                 _selectedTime = TimeOfDay.fromDateTime(startTime);
              }
            }
            
            _filterData();
          }
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading data: $e');
      if (mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error cargando datos: $e')),
        );
      }
    }
  }

  void _filterData() {
    if (_selectedBranchId == null) return;

    setState(() {
      // Filter Employees by Branch
      _filteredEmployees = _allEmployees.where((emp) {
        return emp['branch_id'] == _selectedBranchId;
      }).toList();

      // Filter Services by Branch (via service_branches table)
      // If a service is NOT in service_branches at all, maybe show it everywhere? 
      // Or strictly follow the relation. Let's strictly follow if data exists.
      // If service_branches is empty, we might want to show all services to avoid empty lists initially.
      if (_serviceBranches.isEmpty) {
        _filteredServices = List.from(_allServices);
      } else {
        final serviceIdsInBranch = _serviceBranches
            .where((sb) => sb['branch_id'] == _selectedBranchId)
            .map((sb) => sb['service_id'])
            .toSet();
        
        _filteredServices = _allServices.where((s) => serviceIdsInBranch.contains(s['id'])).toList();
      }

      // Reset selections if they are no longer valid
      if (_selectedEmployeeId != null && !_filteredEmployees.any((e) => e['id'] == _selectedEmployeeId)) {
        _selectedEmployeeId = null;
      }
      if (_selectedServiceId != null && !_filteredServices.any((s) => s['id'] == _selectedServiceId)) {
        _selectedServiceId = null;
      }
    });
  }

  Future<void> _createAppointment() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedBranchId == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Selecciona una sucursal')));
      return;
    }

    setState(() => _isLoading = true);

    try {
      final startDateTime = DateTime(
        _selectedDate.year,
        _selectedDate.month,
        _selectedDate.day,
        _selectedTime.hour,
        _selectedTime.minute,
      );

      // If the selected time is in the future (more than 5 mins from now), force status to 'confirmed'
      if (startDateTime.isAfter(DateTime.now().add(const Duration(minutes: 5)))) {
         if (_status == 'in_process') {
           _status = 'confirmed';
         }
      }

      // Calculate end time (default 45 mins)
      final selectedService = _filteredServices.firstWhere((s) => s['id'] == _selectedServiceId);
      final durationMinutes = selectedService['duration_minutes'] as int;
      final endDateTime = startDateTime.add(Duration(minutes: durationMinutes));

      // Validate Branch Schedule
      final branch = _branches.firstWhere((b) => b['id'] == _selectedBranchId);
      final schedule = List<Map<String, dynamic>>.from(branch['schedule'] ?? []);
      
      if (schedule.isNotEmpty) {
        // schedule index 0 is Monday. DateTime.weekday 1 is Monday.
        // So index = weekday - 1.
        final dayIndex = startDateTime.weekday - 1;
        final dayConfig = schedule.firstWhere((d) => d['day'] == dayIndex, orElse: () => {});
        
        if (dayConfig.isEmpty || dayConfig['active'] != true) {
          if (mounted) {
             setState(() => _isLoading = false);
             ScaffoldMessenger.of(context).showSnackBar(
               const SnackBar(
                 content: Text('La sucursal está cerrada este día.'),
                 backgroundColor: Colors.red,
               ),
             );
          }
          return;
        }

        // Parse open/close times
        // Format "HH:MM"
        final openStr = dayConfig['open'] as String;
        final closeStr = dayConfig['close'] as String;
        
        final openParts = openStr.split(':');
        final closeParts = closeStr.split(':');
        
        final openTime = DateTime(
          startDateTime.year, startDateTime.month, startDateTime.day,
          int.parse(openParts[0]), int.parse(openParts[1])
        );
        
        final closeTime = DateTime(
          startDateTime.year, startDateTime.month, startDateTime.day,
          int.parse(closeParts[0]), int.parse(closeParts[1])
        );

        // Check if appointment is within bounds
        // Start time must be >= openTime
        // End time must be <= closeTime
        if (startDateTime.isBefore(openTime) || endDateTime.isAfter(closeTime)) {
           if (mounted) {
             setState(() => _isLoading = false);
             ScaffoldMessenger.of(context).showSnackBar(
               SnackBar(
                 content: Text('Cita fuera de horario ($openStr - $closeStr).'),
                 backgroundColor: Colors.red,
               ),
             );
          }
          return;
        }
      }



      // Check for conflicts
      final startIso = startDateTime.toUtc().toIso8601String();
      final endIso = endDateTime.toUtc().toIso8601String();

      final conflicts = await Supabase.instance.client
          .from('appointments')
          .select('id')
          .eq('employee_id', _selectedEmployeeId!)
          .neq('status', 'cancelled')
          .neq('status', 'completed')
          .lt('start_time', endIso)
          .gt('end_time', startIso);

      // If editing, remove self from conflicts
      if (widget.appointment != null && widget.appointment!['id'] != null) {
        final currentId = widget.appointment!['id'];
        // conflicts is List<Map<String, dynamic>>
        final conflictList = List<Map<String, dynamic>>.from(conflicts);
        conflictList.removeWhere((c) => c['id'] == currentId);
        
        if (conflictList.isNotEmpty) {
          if (mounted) {
             setState(() => _isLoading = false);
             ScaffoldMessenger.of(context).showSnackBar(
               const SnackBar(
                 content: Text('Este barbero ya tiene una cita en ese horario.'),
                 backgroundColor: Colors.red,
               ),
             );
          }
          return;
        }
      } else {
        if (conflicts.isNotEmpty) {
          if (mounted) {
             setState(() => _isLoading = false);
             ScaffoldMessenger.of(context).showSnackBar(
               const SnackBar(
                 content: Text('Este barbero ya tiene una cita en ese horario.'),
                 backgroundColor: Colors.red,
               ),
             );
          }
          return;
        }
      }

      final appointmentData = {
        'user_id': Supabase.instance.client.auth.currentUser!.id,
        'branch_id': _selectedBranchId,
        'service_id': _selectedServiceId,
        'employee_id': _selectedEmployeeId,
        'client_name': _clientNameController.text,
        'client_phone': _clientPhoneController.text,
        'start_time': startDateTime.toUtc().toIso8601String(),
        'end_time': endDateTime.toUtc().toIso8601String(),
        'status': _status,
        'notes': _notesController.text,
      };
      
      debugPrint('Saving Appointment Data: $appointmentData');

      final isEditing = widget.appointment != null && widget.appointment!['id'] != null;

      if (!isEditing) {
        // Create new
        await Supabase.instance.client.from('appointments').insert(appointmentData);
      } else {
        // Update existing
        await Supabase.instance.client
            .from('appointments')
            .update(appointmentData)
            .eq('id', widget.appointment!['id']);
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(widget.appointment == null ? 'Cita creada exitosamente' : 'Cita actualizada exitosamente')),
        );
        Navigator.pop(context, true); // Return true to refresh
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error al crear cita: $e')));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _showPaymentDialog() async {
    String? selectedMethod;
    await showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cobrar Cita'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Seleccione el método de pago:'),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              decoration: const InputDecoration(
                labelText: 'Método de Pago',
                border: OutlineInputBorder(),
              ),
              items: const [
                DropdownMenuItem(value: 'cash', child: Text('Efectivo')),
                DropdownMenuItem(value: 'card', child: Text('Tarjeta')),
                DropdownMenuItem(value: 'transfer', child: Text('Transferencia')),
              ],
              onChanged: (value) => selectedMethod = value,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () {
              if (selectedMethod != null) {
                Navigator.pop(context);
                _processPayment(selectedMethod!);
              }
            },
            child: const Text('Cobrar y Finalizar'),
          ),
        ],
      ),
    );
  }

  Future<void> _processPayment(String method) async {
    setState(() {
      _status = 'completed';
      _isLoading = true;
    });

    try {
      await Supabase.instance.client.from('appointments').update({
        'status': 'completed',
        'payment_method': method,
      }).eq('id', widget.appointment!['id']);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Pago registrado y cita finalizada')),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al registrar pago: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isEditing = widget.appointment != null && widget.appointment!['id'] != null;
    final isWalkIn = widget.appointment != null && widget.appointment!['id'] == null;
    
    return Scaffold(
      appBar: AppBar(title: Text(isEditing ? 'Editar Cita' : (isWalkIn ? 'Servicio Ahora' : 'Nueva Cita'))),
      body: _isLoading 
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Branch Selector
                    DropdownButtonFormField<String>(
                      value: _selectedBranchId,
                      decoration: const InputDecoration(
                        labelText: 'Sucursal',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.store),
                      ),
                      items: _branches.map((branch) {
                        return DropdownMenuItem(
                          value: branch['id'] as String,
                          child: Text(branch['name']),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() => _selectedBranchId = value);
                        _filterData();
                      },
                    ),
                    const SizedBox(height: 16),

                    // Client Name
                    TextFormField(
                      controller: _clientNameController,
                      decoration: const InputDecoration(
                        labelText: 'Nombre del Cliente',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.person),
                      ),
                      validator: (value) => value!.isEmpty ? 'Requerido' : null,
                    ),
                    const SizedBox(height: 16),

                    // Client Phone
                    TextFormField(
                      controller: _clientPhoneController,
                      decoration: const InputDecoration(
                        labelText: 'Teléfono (Opcional)',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.phone),
                      ),
                      keyboardType: TextInputType.phone,
                    ),
                    const SizedBox(height: 16),
                    
                    // Status Selector removed as per user request (handled automatically or via buttons)

                    // Service Selector
                    DropdownButtonFormField<String>(
                      value: _selectedServiceId,
                      decoration: const InputDecoration(
                        labelText: 'Servicio',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.cut),
                      ),
                      items: _filteredServices.map((service) {
                        return DropdownMenuItem(
                          value: service['id'] as String,
                          child: Text('${service['name']} (\$${service['price']})'),
                        );
                      }).toList(),
                      onChanged: (value) => setState(() => _selectedServiceId = value),
                    ),
                    const SizedBox(height: 16),

                    // Employee Selector
                    DropdownButtonFormField<String>(
                      value: _selectedEmployeeId,
                      decoration: const InputDecoration(
                        labelText: 'Estilista (Opcional)',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.badge),
                      ),
                      items: _filteredEmployees.map((emp) {
                        return DropdownMenuItem(
                          value: emp['id'] as String,
                          child: Text('${emp['first_name']} ${emp['last_name']}'),
                        );
                      }).toList(),
                      onChanged: (value) => setState(() => _selectedEmployeeId = value),
                    ),
                    const SizedBox(height: 24),

                    // Date & Time
                    Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            onTap: () async {
                              final date = await showDatePicker(
                                context: context,
                                initialDate: _selectedDate,
                                firstDate: DateTime.now(),
                                lastDate: DateTime.now().add(const Duration(days: 365)),
                              );
                              if (date != null) setState(() => _selectedDate = date);
                            },
                            child: InputDecorator(
                              decoration: const InputDecoration(
                                labelText: 'Fecha',
                                border: OutlineInputBorder(),
                                prefixIcon: Icon(Icons.calendar_today),
                              ),
                              child: Text(DateFormat('dd/MM/yyyy').format(_selectedDate)),
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: InkWell(
                            onTap: () async {
                              final time = await showTimePicker(
                                context: context,
                                initialTime: _selectedTime,
                              );
                              if (time != null) setState(() => _selectedTime = time);
                            },
                            child: InputDecorator(
                              decoration: const InputDecoration(
                                labelText: 'Hora',
                                border: OutlineInputBorder(),
                                prefixIcon: Icon(Icons.access_time),
                              ),
                              child: Text(_selectedTime.format(context)),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // Notes
                    TextFormField(
                      controller: _notesController,
                      decoration: const InputDecoration(
                        labelText: 'Notas Adicionales',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.note),
                      ),
                      maxLines: 3,
                    ),
                    const SizedBox(height: 32),

                    // Save Button
                    // Action Buttons
                    if (isEditing && _status != 'completed') ...[
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: _showPaymentDialog,
                          style: ElevatedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 16),
                            backgroundColor: Colors.green,
                            foregroundColor: Colors.white,
                          ),
                          icon: const Icon(Icons.attach_money),
                          label: const Text('Cobrar', style: TextStyle(fontSize: 16)),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],

                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _status == 'completed' ? null : _createAppointment,
                        style: ElevatedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          backgroundColor: Theme.of(context).colorScheme.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: Text(
                          isEditing ? 'Actualizar Cita' : 'Crear Cita', 
                          style: const TextStyle(fontSize: 16)
                        ),
                      ),
                    ),
                    
                    // Cancel Button
                    if (isEditing && _status != 'cancelled' && _status != 'completed') ...[
                      const SizedBox(height: 16),
                      SizedBox(
                        width: double.infinity,
                        child: TextButton.icon(
                          onPressed: () async {
                            final confirm = await showDialog<bool>(
                              context: context,
                              builder: (context) => AlertDialog(
                                title: const Text('Cancelar Cita'),
                                content: const Text('¿Estás seguro de que deseas cancelar esta cita?'),
                                actions: [
                                  TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('No')),
                                  TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Sí, Cancelar')),
                                ],
                              ),
                            );
                            
                            if (confirm == true) {
                              setState(() {
                                _status = 'cancelled';
                                _isLoading = true;
                              });
                              try {
                                await Supabase.instance.client
                                    .from('appointments')
                                    .update({'status': 'cancelled'})
                                    .eq('id', widget.appointment!['id']);
                                if (mounted) {
                                  Navigator.pop(context, true);
                                }
                              } catch (e) {
                                if (mounted) {
                                  setState(() => _isLoading = false);
                                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
                                }
                              }
                            }
                          },
                          style: TextButton.styleFrom(
                            foregroundColor: Colors.red,
                            padding: const EdgeInsets.symmetric(vertical: 16),
                          ),
                          icon: const Icon(Icons.cancel_outlined),
                          label: const Text('Cancelar Cita', style: TextStyle(fontSize: 16)),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
    );
  }
}
