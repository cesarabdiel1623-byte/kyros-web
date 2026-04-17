import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/models/employee.dart';
import 'package:kyros/screens/management/employees/add_edit_employee_screen.dart';

class EmployeesScreen extends StatefulWidget {
  final String? branchId;
  const EmployeesScreen({super.key, this.branchId});

  @override
  State<EmployeesScreen> createState() => _EmployeesScreenState();
}

class _EmployeesScreenState extends State<EmployeesScreen> {
  List<Employee> _employees = [];
  Map<String, List<Employee>> _groupedEmployees = {};
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadEmployees();
  }

  Future<void> _loadEmployees() async {
    try {
      var query = Supabase.instance.client
          .from('employees')
          .select();
      
      if (widget.branchId != null && widget.branchId!.isNotEmpty) {
        query = query.eq('branch_id', widget.branchId!);
      }

      final data = await query.order('role', ascending: true).order('first_name', ascending: true);
      
      if (mounted) {
        setState(() {
          _employees = (data as List).map((map) => Employee.fromMap(map)).toList();
          _groupEmployees();
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar empleados: $e')),
        );
      }
    }
  }

  void _groupEmployees() {
    _groupedEmployees = {};
    for (var emp in _employees) {
      final role = emp.role ?? 'Sin Rol';
      if (!_groupedEmployees.containsKey(role)) {
        _groupedEmployees[role] = [];
      }
      _groupedEmployees[role]!.add(emp);
    }
  }

  Future<void> _deleteEmployee(String id) async {
    try {
      await Supabase.instance.client.from('employees').delete().eq('id', id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Empleado eliminado')),
        );
        _loadEmployees();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al eliminar: $e')),
        );
      }
    }
  }

  Future<void> _navigateToAddEdit({Employee? employee}) async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => AddEditEmployeeScreen(
          employee: employee,
          initialBranchId: widget.branchId,
        ),
      ),
    );

    if (result == true) {
      _loadEmployees();
    }
  }

  @override
  Widget build(BuildContext context) {
    final roles = _groupedEmployees.keys.toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Gestión de Empleados'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _employees.isEmpty
              ? const Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.people, size: 64, color: Colors.grey),
                      SizedBox(height: 16),
                      Text(
                        'No hay empleados en esta sucursal',
                        style: TextStyle(color: Colors.grey, fontSize: 16),
                      ),
                    ],
                  ),
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: roles.length,
                  itemBuilder: (context, roleIndex) {
                    final role = roles[roleIndex];
                    final emps = _groupedEmployees[role]!;

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 12.0, horizontal: 8.0),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF10B981),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: const Icon(Icons.assignment_ind, size: 12, color: Colors.white),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                role[0].toUpperCase() + role.substring(1).toLowerCase(),
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.bold,
                                  color: Theme.of(context).textTheme.bodyLarge?.color,
                                  letterSpacing: 0.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                        ...emps.map((employee) {
                          Color color;
                          try {
                            if (employee.color != null && employee.color!.isNotEmpty) {
                              String hexColor = employee.color!.replaceAll('#', '');
                              if (hexColor.length == 6) {
                                hexColor = 'FF' + hexColor;
                              }
                              color = Color(int.parse(hexColor, radix: 16));
                            } else {
                              color = Theme.of(context).colorScheme.primaryContainer;
                            }
                          } catch (e) {
                            color = Theme.of(context).colorScheme.primaryContainer;
                          }
                          
                          final textColor = ThemeData.estimateBrightnessForColor(color) == Brightness.dark 
                              ? Colors.white 
                              : Colors.black;

                          return Card(
                            margin: const EdgeInsets.only(bottom: 12),
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                              side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
                            ),
                            child: ListTile(
                              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                              leading: CircleAvatar(
                                radius: 25,
                                backgroundColor: color,
                                child: Text(
                                  employee.firstName[0].toUpperCase(),
                                  style: TextStyle(
                                    color: textColor,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 20,
                                  ),
                                ),
                              ),
                              title: Text(
                                employee.fullName,
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                              ),
                              subtitle: employee.phone != null 
                                  ? Padding(
                                      padding: const EdgeInsets.only(top: 4),
                                      child: Row(
                                        children: [
                                          const Icon(Icons.phone, size: 14, color: Colors.grey),
                                          const SizedBox(width: 4),
                                          Text(employee.phone!, style: const TextStyle(fontSize: 13)),
                                        ],
                                      ),
                                    )
                                  : null,
                              trailing: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    height: 38,
                                    width: 38,
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEF4444).withOpacity(
                                        Theme.of(context).brightness == Brightness.dark ? 0.15 : 0.10
                                      ),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: IconButton(
                                      icon: const Icon(Icons.delete, color: Color(0xFFEF4444), size: 18),
                                      onPressed: () {
                                        showDialog(
                                          context: context,
                                          builder: (context) => AlertDialog(
                                            title: const Text('Eliminar Empleado'),
                                            content: Text('¿Confirmas que quieres eliminar a "${employee.fullName}"?'),
                                            actions: [
                                              TextButton(
                                                onPressed: () => Navigator.pop(context),
                                                child: const Text('Cancelar'),
                                              ),
                                              TextButton(
                                                onPressed: () {
                                                  Navigator.pop(context);
                                                  _deleteEmployee(employee.id);
                                                },
                                                style: TextButton.styleFrom(foregroundColor: const Color(0xFFEF4444)),
                                                child: const Text('Eliminar'),
                                              ),
                                            ],
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              onTap: () => _navigateToAddEdit(employee: employee),
                            ),
                          );
                        }).toList(),
                      ],
                    );
                  },
                ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _navigateToAddEdit(),
        backgroundColor: const Color(0xFF3B82F6),
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: const Text('Nuevo Empleado', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
    );
  }
}
