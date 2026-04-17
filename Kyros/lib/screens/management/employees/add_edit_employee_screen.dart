import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/models/employee.dart';

class AddEditEmployeeScreen extends StatefulWidget {
  final Employee? employee;
  final String? initialBranchId;

  const AddEditEmployeeScreen({super.key, this.employee, this.initialBranchId});

  @override
  State<AddEditEmployeeScreen> createState() => _AddEditEmployeeScreenState();
}

class _AddEditEmployeeScreenState extends State<AddEditEmployeeScreen> {
  final _formKey = GlobalKey<FormState>();
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final _phoneController = TextEditingController();
  
  String? _selectedRole;
  List<String> _roles = [];
  bool _isLoadingRoles = true;

  String? _selectedBranchId;
  List<Map<String, dynamic>> _branches = [];
  bool _isLoadingBranches = true;
  
  // Color selection
  String _selectedColor = '0xFF2196F3'; // Default Blue
  final List<String> _availableColors = [
    '0xFFF44336', // Red
    '0xFFE91E63', // Pink
    '0xFF9C27B0', // Purple
    '0xFF673AB7', // Deep Purple
    '0xFF3F51B5', // Indigo
    '0xFF2196F3', // Blue
    '0xFF03A9F4', // Light Blue
    '0xFF00BCD4', // Cyan
    '0xFF009688', // Teal
    '0xFF4CAF50', // Green
    '0xFF8BC34A', // Light Green
    '0xFFCDDC39', // Lime
    '0xFFFFEB3B', // Yellow
    '0xFFFFC107', // Amber
    '0xFFFF9800', // Orange
    '0xFFFF5722', // Deep Orange
    '0xFF795548', // Brown
    '0xFF9E9E9E', // Grey
    '0xFF607D8B', // Blue Grey
  ];

  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _loadRoles();
    _loadBranches();
    if (widget.employee != null) {
      _firstNameController.text = widget.employee!.firstName;
      _lastNameController.text = widget.employee!.lastName;
      _phoneController.text = widget.employee!.phone ?? '';
      _selectedBranchId = widget.employee!.branchId;
      
      if (widget.employee!.color != null) {
        _selectedColor = widget.employee!.color!;
      }
    } else if (widget.initialBranchId != null) {
      _selectedBranchId = widget.initialBranchId;
    }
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
          _isLoadingBranches = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading branches: $e');
      if (mounted) {
        setState(() => _isLoadingBranches = false);
      }
    }
  }

  Future<void> _loadRoles() async {
    try {
      final data = await Supabase.instance.client
          .from('job_roles')
          .select('name')
          .order('name', ascending: true);
      
      if (mounted) {
        setState(() {
          _roles = (data as List).map((e) => e['name'] as String).toList();
          
          // If editing, ensure the current role is selected even if not in list (though it should be)
          if (widget.employee?.role != null) {
             if (!_roles.contains(widget.employee!.role)) {
               _roles.add(widget.employee!.role!);
             }
             _selectedRole = widget.employee!.role;
          }
          _isLoadingRoles = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading roles: $e');
      if (mounted) {
        setState(() => _isLoadingRoles = false);
      }
    }
  }

  Future<void> _manageRoles() async {
    await showDialog(
      context: context,
      builder: (context) => _ManageRolesDialog(
        currentRoles: _roles,
        onRolesChanged: () {
          _loadRoles();
        },
      ),
    );
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _saveEmployee() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isLoading = true;
    });

    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) throw 'Usuario no autenticado';

      final data = {
        'user_id': user.id,
        'first_name': _firstNameController.text.trim(),
        'last_name': _lastNameController.text.trim(),
        'role': _selectedRole,
        'phone': _phoneController.text.trim().isEmpty ? null : _phoneController.text.trim(),
        'color': _selectedColor,
        'branch_id': _selectedBranchId,
      };

      if (widget.employee == null) {
        await Supabase.instance.client.from('employees').insert(data);
      } else {
        await Supabase.instance.client
            .from('employees')
            .update(data)
            .eq('id', widget.employee!.id);
      }

      if (mounted) {
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al guardar: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isEditing = widget.employee != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(isEditing ? 'Editar Empleado' : 'Nuevo Empleado'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _firstNameController,
                      decoration: const InputDecoration(
                        labelText: 'Nombre',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.person),
                      ),
                      validator: (value) => value!.isEmpty ? 'Requerido' : null,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: TextFormField(
                      controller: _lastNameController,
                      decoration: const InputDecoration(
                        labelText: 'Apellido',
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) => value!.isEmpty ? 'Requerido' : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: _isLoadingRoles 
                      ? const Center(child: CircularProgressIndicator())
                      : DropdownButtonFormField<String>(
                          value: _selectedRole,
                          decoration: const InputDecoration(
                            labelText: 'Cargo',
                            border: OutlineInputBorder(),
                            prefixIcon: Icon(Icons.work),
                          ),
                          items: _roles.map((role) {
                            return DropdownMenuItem(
                              value: role,
                              child: Text(role),
                            );
                          }).toList(),
                          onChanged: (value) {
                            setState(() {
                              _selectedRole = value;
                            });
                          },
                          validator: (value) => value == null ? 'Selecciona un cargo' : null,
                        ),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    onPressed: _manageRoles,
                    icon: const Icon(Icons.settings),
                    tooltip: 'Gestionar Cargos',
                    style: IconButton.styleFrom(
                      backgroundColor: Theme.of(context).colorScheme.surfaceVariant,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              _isLoadingBranches
                  ? const Center(child: CircularProgressIndicator())
                  : DropdownButtonFormField<String>(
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
                        setState(() {
                          _selectedBranchId = value;
                        });
                      },
                      validator: (value) => value == null ? 'Requerido' : null,
                    ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _phoneController,
                decoration: const InputDecoration(
                  labelText: 'Teléfono',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.phone),
                ),
                keyboardType: TextInputType.phone,
              ),
              const SizedBox(height: 24),
              const Text(
                'Color Identificador',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: _availableColors.map((colorHex) {
                  final color = Color(int.parse(colorHex));
                  final isSelected = _selectedColor == colorHex;
                  return GestureDetector(
                    onTap: () {
                      setState(() {
                        _selectedColor = colorHex;
                      });
                    },
                    child: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: color,
                        shape: BoxShape.circle,
                        border: isSelected 
                            ? Border.all(color: Colors.black, width: 3)
                            : null,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.1),
                            blurRadius: 4,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: isSelected
                          ? const Icon(Icons.check, color: Colors.white)
                          : null,
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 32),
              ElevatedButton(
                onPressed: _isLoading ? null : _saveEmployee,
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(isEditing ? 'Actualizar Empleado' : 'Crear Empleado'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ManageRolesDialog extends StatefulWidget {
  final List<String> currentRoles;
  final VoidCallback onRolesChanged;

  const _ManageRolesDialog({
    required this.currentRoles,
    required this.onRolesChanged,
  });

  @override
  State<_ManageRolesDialog> createState() => _ManageRolesDialogState();
}

class _ManageRolesDialogState extends State<_ManageRolesDialog> {
  final _newRoleController = TextEditingController();
  bool _isAdding = false;
  List<String> _roles = [];

  @override
  void initState() {
    super.initState();
    _roles = List.from(widget.currentRoles);
  }

  Future<void> _addRole() async {
    final name = _newRoleController.text.trim();
    if (name.isEmpty) return;

    setState(() => _isAdding = true);
    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user != null) {
        await Supabase.instance.client.from('job_roles').insert({
          'user_id': user.id,
          'name': name,
        });
        _newRoleController.clear();
        await _refreshRoles();
        widget.onRolesChanged();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al agregar: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isAdding = false);
    }
  }

  Future<void> _deleteRole(String name) async {
    try {
      await Supabase.instance.client
          .from('job_roles')
          .delete()
          .eq('name', name);
      await _refreshRoles();
      widget.onRolesChanged();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al eliminar: $e')),
        );
      }
    }
  }

  Future<void> _refreshRoles() async {
    final data = await Supabase.instance.client
        .from('job_roles')
        .select('name')
        .order('name', ascending: true);
    if (mounted) {
      setState(() {
        _roles = (data as List).map((e) => e['name'] as String).toList();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Gestionar Cargos'),
      content: SizedBox(
        width: double.maxFinite,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _newRoleController,
                    decoration: const InputDecoration(
                      hintText: 'Nuevo cargo...',
                      isDense: true,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: _isAdding ? null : _addRole,
                  icon: _isAdding 
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.add_circle, color: Colors.blue),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Flexible(
              child: _roles.isEmpty
                  ? const Text('No hay cargos personalizados.', style: TextStyle(color: Colors.grey))
                  : ListView.builder(
                      shrinkWrap: true,
                      itemCount: _roles.length,
                      itemBuilder: (context, index) {
                        final role = _roles[index];
                        return ListTile(
                          title: Text(role),
                          contentPadding: EdgeInsets.zero,
                          trailing: IconButton(
                            icon: const Icon(Icons.delete, color: Colors.red, size: 20),
                            onPressed: () => _deleteRole(role),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cerrar'),
        ),
      ],
    );
  }
}
