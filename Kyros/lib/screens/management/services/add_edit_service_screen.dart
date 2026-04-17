import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/models/service.dart';
import 'package:kyros/models/branch.dart';
import 'package:kyros/models/job_role.dart';

class AddEditServiceScreen extends StatefulWidget {
  final Service? service;
  final String? initialBranchId;

  const AddEditServiceScreen({super.key, this.service, this.initialBranchId});

  @override
  State<AddEditServiceScreen> createState() => _AddEditServiceScreenState();
}

class _AddEditServiceScreenState extends State<AddEditServiceScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _priceController = TextEditingController();
  final _durationController = TextEditingController();
  bool _isLoading = false;
  
  List<Branch> _branches = [];
  final Set<String> _selectedBranchIds = {};
  bool _isLoadingBranches = true;

  List<JobRole> _jobRoles = [];
  String? _selectedJobRoleId;
  bool _isLoadingRoles = true;

  @override
  void initState() {
    super.initState();
    if (widget.service != null) {
      _nameController.text = widget.service!.name;
      _priceController.text = widget.service!.price.toString();
      _durationController.text = widget.service!.durationMinutes.toString();
    }
    _loadBranchesAndSelection();
    _loadJobRoles();
  }

  Future<void> _loadBranchesAndSelection() async {
    try {
      final client = Supabase.instance.client;
      
      // Load all branches
      final branchesData = await client.from('branches').select().order('name');
      final branches = (branchesData as List).map((m) => Branch.fromMap(m)).toList();

      // If editing, load selected branches
      if (widget.service != null) {
        final selectedData = await client
            .from('service_branches')
            .select('branch_id')
            .eq('service_id', widget.service!.id);
        
        final selectedIds = (selectedData as List)
            .map((m) => m['branch_id'] as String)
            .toSet();
            
        setState(() {
          _branches = branches;
          _selectedBranchIds.addAll(selectedIds);
          _isLoadingBranches = false;
        });
      } else {
        setState(() {
          _branches = branches;
          if (widget.initialBranchId != null) {
            _selectedBranchIds.add(widget.initialBranchId!);
          }
          _isLoadingBranches = false;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar sucursales: $e')),
        );
        setState(() => _isLoadingBranches = false);
      }
    }
  }

  Future<void> _loadJobRoles() async {
    try {
      final client = Supabase.instance.client;
      
      // Load all job roles
      final rolesData = await client.from('job_roles').select().order('name');
      final roles = (rolesData as List).map((m) => JobRole.fromMap(m)).toList();

      // If editing, get the service's job_role_id
      String? selectedRoleId;
      if (widget.service != null) {
        final serviceData = await client
            .from('services')
            .select('job_role_id')
            .eq('id', widget.service!.id)
            .single();
        selectedRoleId = serviceData['job_role_id'] as String?;
      }
      
      setState(() {
        _jobRoles = roles;
        _selectedJobRoleId = selectedRoleId;
        _isLoadingRoles = false;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar roles: $e')),
        );
        setState(() => _isLoadingRoles = false);
      }
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _priceController.dispose();
    _durationController.dispose();
    super.dispose();
  }

  Future<void> _saveService() async {
    if (!_formKey.currentState!.validate()) return;

    if (_selectedBranchIds.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Por favor selecciona al menos una sucursal')),
      );
      return;
    }

    if (_selectedJobRoleId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Por favor selecciona un rol que pueda atender este servicio')),
      );
      return;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      final name = _nameController.text.trim();
      final price = double.parse(_priceController.text.trim());
      final duration = int.parse(_durationController.text.trim());
      final client = Supabase.instance.client;
      final user = client.auth.currentUser;

      if (user == null) throw 'Usuario no autenticado';

      final serviceData = {
        'user_id': user.id,
        'name': name,
        'price': price,
        'duration_minutes': duration,
        'job_role_id': _selectedJobRoleId,
      };

      String serviceId;

      if (widget.service == null) {
        // Create and get ID
        final res = await client.from('services').insert(serviceData).select();
        serviceId = res[0]['id'];
      } else {
        // Update
        serviceId = widget.service!.id;
        await client
            .from('services')
            .update(serviceData)
            .eq('id', serviceId);
            
        // Delete existing links to replace them
        await client.from('service_branches').delete().eq('service_id', serviceId);
      }

      // Insert new links
      if (_selectedBranchIds.isNotEmpty) {
        final links = _selectedBranchIds.map((branchId) => {
          'service_id': serviceId,
          'branch_id': branchId,
        }).toList();
        
        await client.from('service_branches').insert(links);
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(widget.service != null ? 'Servicio actualizado' : 'Servicio creado')),
        );
        Navigator.pop(context, true); // Return true to indicate success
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
    final isEditing = widget.service != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(isEditing ? 'Editar Servicio' : 'Nuevo Servicio'),
      ),
      body: SingleChildScrollView(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          top: 16,
          // Ensure button is never hidden behind the system navigation bar
          bottom: 16 + MediaQuery.of(context).padding.bottom,
        ),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _nameController,
                decoration: InputDecoration(
                  labelText: 'Nombre del Servicio',
                  filled: true,
                  fillColor: Theme.of(context).brightness == Brightness.dark
                      ? const Color(0xFF1E1E1C)
                      : Colors.grey[100],
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                  prefixIcon: const Icon(Icons.cut, color: Colors.grey),
                ),
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Por favor ingresa un nombre';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _priceController,
                decoration: InputDecoration(
                  labelText: 'Precio',
                  filled: true,
                  fillColor: Theme.of(context).brightness == Brightness.dark
                      ? const Color(0xFF1E1E1C)
                      : Colors.grey[100],
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                  prefixIcon: const Icon(Icons.attach_money, color: Colors.grey),
                ),
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Por favor ingresa un precio';
                  }
                  if (double.tryParse(value) == null) {
                    return 'Ingresa un número válido';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _durationController,
                decoration: InputDecoration(
                  labelText: 'Duración (minutos)',
                  filled: true,
                  fillColor: Theme.of(context).brightness == Brightness.dark
                      ? const Color(0xFF1E1E1C)
                      : Colors.grey[100],
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                  prefixIcon: const Icon(Icons.timer, color: Colors.grey),
                ),
                keyboardType: TextInputType.number,
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Por favor ingresa la duración';
                  }
                  if (int.tryParse(value) == null) {
                    return 'Ingresa un número entero';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 24),
              const Text(
                'Rol que puede atender este servicio',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              if (_isLoadingRoles)
                const Center(child: CircularProgressIndicator())
              else if (_jobRoles.isEmpty)
                const Text(
                  'No se encontraron roles. Contacta al administrador.',
                  style: TextStyle(color: Colors.grey),
                )
              else
                DropdownButtonFormField<String>(
                  value: _selectedJobRoleId,
                  decoration: InputDecoration(
                    labelText: 'Selecciona un rol',
                    filled: true,
                    fillColor: Theme.of(context).brightness == Brightness.dark
                        ? const Color(0xFF1E1E1C)
                        : Colors.grey[100],
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    prefixIcon: const Icon(Icons.work, color: Colors.grey),
                  ),
                  items: _jobRoles.map((role) {
                    return DropdownMenuItem(
                      value: role.id,
                      child: Text(role.name),
                    );
                  }).toList(),
                  onChanged: (value) {
                    setState(() {
                      _selectedJobRoleId = value;
                    });
                  },
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Por favor selecciona un rol';
                    }
                    return null;
                  },
                ),
              const SizedBox(height: 24),
              const Text(
                'Disponibilidad en Sucursales',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              if (_isLoadingBranches)
                const Center(child: CircularProgressIndicator())
              else if (_branches.isEmpty)
                const Text(
                  'No tienes sucursales registradas. Ve a "Sucursales" para crear una.',
                  style: TextStyle(color: Colors.grey),
                )
              else
                Container(
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: Theme.of(context).brightness == Brightness.dark
                          ? Colors.grey.withOpacity(0.1)
                          : Colors.grey.shade200,
                    ),
                  ),
                  child: Column(
                    children: _branches.map((branch) {
                      final isSelected = _selectedBranchIds.contains(branch.id);
                      return CheckboxListTile(
                        title: Text(branch.name, style: const TextStyle(fontWeight: FontWeight.bold)),
                        subtitle: Text(branch.address, maxLines: 1, overflow: TextOverflow.ellipsis),
                        value: isSelected,
                        activeColor: const Color(0xFF3B82F6),
                        checkboxShape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
                        onChanged: (bool? value) {
                          setState(() {
                            if (value == true) {
                              _selectedBranchIds.add(branch.id);
                            } else {
                              _selectedBranchIds.remove(branch.id);
                            }
                          });
                        },
                      );
                    }).toList(),
                  ),
                ),
              const SizedBox(height: 32),
              ElevatedButton(
                onPressed: _isLoading ? null : _saveService,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF3B82F6),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : Text(
                        isEditing ? 'Actualizar Servicio' : 'Crear Servicio',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
