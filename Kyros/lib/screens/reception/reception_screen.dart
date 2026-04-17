import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/screens/reception/new_appointment_screen.dart';

class ReceptionScreen extends StatefulWidget {
  const ReceptionScreen({super.key});

  @override
  State<ReceptionScreen> createState() => _ReceptionScreenState();
}

class _ReceptionScreenState extends State<ReceptionScreen> {
  DateTime _selectedDate = DateTime.now();
  String? _selectedBranchId;
  List<Map<String, dynamic>> _branches = [];
  bool _isLoadingBranches = true;
  Timer? _statusUpdateTimer;

  @override
  void initState() {
    super.initState();
    _loadBranches();
    
    // Check for status updates every minute
    _statusUpdateTimer = Timer.periodic(const Duration(minutes: 1), (timer) async {
      try {
        await Supabase.instance.client.rpc('auto_update_appointment_statuses');
      } catch (e) {
        debugPrint('Error auto-updating statuses: $e');
      }
    });
  }

  @override
  void dispose() {
    _statusUpdateTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadBranches() async {
    try {
      // Auto-update statuses
      await Supabase.instance.client.rpc('auto_update_appointment_statuses');
    } catch (e) {
      debugPrint('Error updating statuses: $e');
    }

    try {
      final response = await Supabase.instance.client.from('branches').select('id, name').order('name', ascending: true);
      if (mounted) {
        setState(() {
          _branches = List<Map<String, dynamic>>.from(response);
          if (_branches.isNotEmpty) {
            _selectedBranchId = _branches.first['id'];
          }
          _isLoadingBranches = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading branches: $e');
      if (mounted) setState(() => _isLoadingBranches = false);
    }
  }

  List<DateTime> _getCurrentWeek() {
    final now = DateTime.now();
    // Find the most recent Monday (or today if it's Monday)
    // weekday: 1 = Mon, 7 = Sun
    final monday = now.subtract(Duration(days: now.weekday - 1));
    return List.generate(7, (index) => monday.add(Duration(days: index)));
  }

  @override
  Widget build(BuildContext context) {
    final weekDays = _getCurrentWeek();

    return Scaffold(
      backgroundColor: Colors.grey[50], // Lighter background
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: _isLoadingBranches 
            ? const Text('Cargando...', style: TextStyle(color: Colors.black)) 
            : Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.grey.shade300),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _selectedBranchId,
                    isDense: true,
                    icon: const Icon(Icons.keyboard_arrow_down, color: Colors.black87),
                    style: const TextStyle(
                      color: Colors.black87, 
                      fontSize: 16, 
                      fontWeight: FontWeight.w600
                    ),
                    items: _branches.isEmpty 
                      ? [const DropdownMenuItem(value: null, child: Text("Sin Sucursales"))]
                      : _branches.map((branch) {
                        return DropdownMenuItem(
                          value: branch['id'] as String,
                          child: Text(branch['name']),
                        );
                      }).toList(),
                    onChanged: (value) {
                      if (value != null) setState(() => _selectedBranchId = value);
                    },
                ),
              ),
            ),
        centerTitle: false,
        // Removed notification icon as requested
      ),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Action Buttons Row

                  // Action Buttons Row
                  Row(
                    children: [
                      Expanded(
                        child: _buildActionButton(
                          context,
                          icon: Icons.calendar_month,
                          label: 'Agendar Cita',
                          subLabel: 'Programar',
                          color: Theme.of(context).colorScheme.primary,
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (_) => const NewAppointmentScreen()),
                            ).then((value) {
                              if (value == true) {
                                setState(() {}); // Refresh list
                              }
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: _buildActionButton(
                          context,
                          icon: Icons.flash_on,
                          label: 'Servicio Ahora',
                          subLabel: 'Walk-in',
                          color: Colors.orange,
                          onTap: () async {
                            // Navigate to NewAppointmentScreen with current time
                            final result = await Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => NewAppointmentScreen(
                                  appointment: {
                                    'start_time': DateTime.now().toIso8601String(),
                                    'branch_id': _selectedBranchId, // Pass selected branch
                                  },
                                ),
                              ),
                            );
                            if (result == true) {
                                setState(() {});
                            }
                          },
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Weekly Calendar Strip (Fixed Mon-Sun)
            SizedBox(
              height: 85,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: weekDays.map((date) {
                  final isSelected = isSameDay(date, _selectedDate);
                  final isToday = isSameDay(date, DateTime.now());
                  
                  return GestureDetector(
                    onTap: () => setState(() => _selectedDate = date),
                    child: Container(
                      width: 45,
                      margin: const EdgeInsets.symmetric(horizontal: 2),
                      decoration: BoxDecoration(
                        color: isSelected ? Theme.of(context).colorScheme.primary : (isToday ? Colors.blue.shade50 : Colors.white),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isSelected ? Colors.transparent : Colors.grey.shade200,
                        ),
                        boxShadow: isSelected ? [
                          BoxShadow(
                            color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                            blurRadius: 6,
                            offset: const Offset(0, 3),
                          )
                        ] : null,
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            DateFormat('EEE', 'es_ES').format(date).toUpperCase().substring(0, 3),
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: isSelected ? Colors.white : Colors.grey[600],
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            date.day.toString(),
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                              color: isSelected ? Colors.white : Colors.black87,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
            
            const SizedBox(height: 4),
            
            // Appointments List (Real Data)
            Expanded(
              child: Container(
                width: double.infinity,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(32),
                    topRight: Radius.circular(32),
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black12,
                      blurRadius: 10,
                      offset: Offset(0, -5),
                    )
                  ]
                ),
                child: Column(
                  children: [
                    const SizedBox(height: 16),
                    Expanded(
                      child: _selectedBranchId == null 
                          ? const Center(child: Text('Selecciona una sucursal'))
                          : StreamBuilder<List<Map<String, dynamic>>>(
                              stream: Supabase.instance.client
                                  .from('appointments')
                                  .stream(primaryKey: ['id'])
                                  .eq('branch_id', _selectedBranchId!)
                                  .order('start_time'),
                              builder: (context, snapshot) {
                                if (snapshot.hasError) {
                                  return Center(child: Text('Error: ${snapshot.error}'));
                                }
                                if (!snapshot.hasData) {
                                  return const Center(child: CircularProgressIndicator());
                                }
                                
                                final appointments = snapshot.data!.where((appt) {
                                  final apptDate = DateTime.parse(appt['start_time']).toLocal();
                                  final status = appt['status'] as String?;
                                  return isSameDay(apptDate, _selectedDate) && status != 'completed' && status != 'cancelled';
                                }).toList();

                                if (appointments.isEmpty) {
                                  return Center(
                                    child: Column(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Icon(Icons.event_busy, size: 48, color: Colors.grey[300]),
                                        const SizedBox(height: 16),
                                        Text(
                                          'No hay citas para este día',
                                          style: TextStyle(color: Colors.grey[500]),
                                        ),
                                      ],
                                    ),
                                  );
                                }

                                return ListView.builder(
                                  physics: const AlwaysScrollableScrollPhysics(),
                                  padding: const EdgeInsets.symmetric(horizontal: 16),
                                  itemCount: appointments.length,
                                  itemBuilder: (context, index) {
                                    final appt = appointments[index];
                                    final startTime = DateTime.parse(appt['start_time']).toLocal();
                                    
                                    return InkWell(
                                      onTap: () async {
                                        final result = await Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (context) => NewAppointmentScreen(
                                              appointment: appt,
                                            ),
                                          ),
                                        );
                                        if (result == true) {
                                          setState(() {});
                                        }
                                      },
                                      child: _buildAppointmentCard(
                                        context,
                                        time: DateFormat('hh:mm a').format(startTime),
                                        clientName: appt['client_name'],
                                        service: 'Servicio', // Join with services table later
                                        stylist: 'Estilista', // Join with employees table later
                                        status: appt['status'] ?? 'Pendiente',
                                        color: _getStatusColor(appt['status']),
                                      ),
                                    );
                                  },
                                );
                              },
                            ),
                    ),
                  ],
                ),
              ),
            ),
          ],
      ),
      ),
    );
  }

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'confirmed': return Colors.green;
      case 'in_process': return Colors.purple;
      case 'pending': return Colors.orange;
      case 'completed': return Colors.blue;
      case 'cancelled': return Colors.red;
      default: return Colors.grey;
    }
  }

  Widget _buildActionButton(
    BuildContext context, {
    required IconData icon,
    required String label,
    required String subLabel,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      elevation: 1,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.grey.shade100),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: color.withOpacity(0.1),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: color, size: 26),
              ),
              const SizedBox(height: 16),
              Text(
                label,
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                subLabel,
                style: TextStyle(fontSize: 13, color: Colors.grey[600]),
              ),
            ],
          ),
        ),
      ),
    );
  }

  bool isSameDay(DateTime? a, DateTime? b) {
    if (a == null || b == null) return false;
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }

  Widget _buildAppointmentCard(
    BuildContext context, {
    required String time,
    required String clientName,
    required String service,
    required String stylist,
    required String status,
    required Color color,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.grey.shade100),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.02),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Row(
          children: [
            Column(
              children: [
                Text(
                  time.split(' ')[0],
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  time.split(' ')[1],
                  style: TextStyle(
                    fontSize: 12,
                    color: Colors.grey[600],
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            const SizedBox(width: 16),
            Container(
              width: 4,
              height: 40,
              decoration: BoxDecoration(
                color: color,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    clientName,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '$service • con $stylist',
                    style: TextStyle(
                      fontSize: 13,
                      color: Colors.grey[600],
                    ),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                status,
                style: TextStyle(
                  color: color,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

extension StringExtension on String {
  String capitalize() {
    return "${this[0].toUpperCase()}${substring(1)}";
  }
}
