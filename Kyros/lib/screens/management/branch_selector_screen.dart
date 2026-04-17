import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/models/branch.dart';

class BranchSelectorScreen extends StatefulWidget {
  final String title;
  final Function(Branch)? onSelect;

  const BranchSelectorScreen({super.key, required this.title, this.onSelect});

  @override
  State<BranchSelectorScreen> createState() => _BranchSelectorScreenState();
}

class _BranchSelectorScreenState extends State<BranchSelectorScreen> {
  List<Branch> _branches = [];
  Map<String, int> _employeeCounts = {};
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    try {
      final branchesData = await Supabase.instance.client
          .from('branches')
          .select()
          .order('name', ascending: true);
      
      final employeesData = await Supabase.instance.client
          .from('employees')
          .select('branch_id');

      final Map<String, int> counts = {};
      
      for (var emp in (employeesData as List)) {
        final bId = emp['branch_id']?.toString();
        if (bId != null) {
          counts[bId] = (counts[bId] ?? 0) + 1;
        }
      }
      
      if (mounted) {
        setState(() {
          _branches = (branchesData as List).map((map) => Branch.fromMap(map)).toList();
          _employeeCounts = counts;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar datos: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _branches.isEmpty
              ? const Center(
                  child: Text('No hay sucursales disponibles'),
                )
              : ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                  itemCount: _branches.length,
                  itemBuilder: (context, index) {
                    final branch = _branches[index];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.grey.withOpacity(
                          Theme.of(context).brightness == Brightness.dark ? 0.12 : 0.15
                        )),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.05),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: ListTile(
                        contentPadding: const EdgeInsets.all(16),
                        leading: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFF3B82F6),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(
                            Icons.store,
                            color: Colors.white,
                            size: 24,
                          ),
                        ),
                        title: Text(
                          branch.name,
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 17,
                            color: Theme.of(context).textTheme.bodyLarge?.color,
                          ),
                        ),
                        subtitle: Padding(
                          padding: const EdgeInsets.only(top: 4.0),
                          child: Text(
                            '${_employeeCounts[branch.id] ?? 0} empleado(s)',
                            style: TextStyle(
                              color: Colors.grey[600],
                              fontSize: 13,
                              height: 1.3,
                            ),
                          ),
                        ),
                        onTap: () {
                          if (widget.onSelect != null) {
                            widget.onSelect!(branch);
                          } else {
                            Navigator.pop(context, branch);
                          }
                        },
                      ),
                    );
                  },
                ),
    );
  }
}
