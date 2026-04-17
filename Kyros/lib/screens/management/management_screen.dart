import 'package:flutter/material.dart';
import 'package:kyros/screens/management/services/services_screen.dart';
import 'package:kyros/screens/management/branches/branches_screen.dart';
import 'package:kyros/screens/management/employees/employees_screen.dart';
import 'package:kyros/screens/management/branch_selector_screen.dart';
import 'package:kyros/models/branch.dart';

class ManagementScreen extends StatelessWidget {
  final bool isBranchUser;
  final String? branchId;

  const ManagementScreen({super.key, this.isBranchUser = false, this.branchId});

  void _navigateToFeature(BuildContext context, String feature) {
    if (isBranchUser) {
      if (feature == 'employees') {
        Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => EmployeesScreen(branchId: branchId)),
        );
      } else {
        Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => ServicesScreen(branchId: branchId)),
        );
      }
      return;
    }

    // Owner:
    if (feature == 'services') {
      // Services are global for the business in web, no branch selection needed
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const ServicesScreen()),
      );
    } else {
      // Employees still require branch selection
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => BranchSelectorScreen(
            title: 'Selecciona una Sucursal',
            onSelect: (branch) {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => EmployeesScreen(branchId: branch.id)),
              );
            },
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 10),
            _buildManagementCard(
              context,
              icon: Icons.cut,
              color: const Color(0xFF3B82F6), // Azul servicios
              title: 'Servicios',
              subtitle: 'Precios, duración y disponibilidad',
              onTap: () => _navigateToFeature(context, 'services'),
            ),
            const SizedBox(height: 16),
            _buildManagementCard(
              context,
              icon: Icons.people,
              color: const Color(0xFF10B981), // Verde empleados
              title: 'Empleados',
              subtitle: 'Equipo de trabajo y roles',
              onTap: () => _navigateToFeature(context, 'employees'),
            ),
            if (!isBranchUser) ...[
              const SizedBox(height: 16),
              _buildManagementCard(
                context,
                icon: Icons.store,
                color: const Color(0xFFF59E0B), // Naranja sucursales
                title: 'Sucursales',
                subtitle: 'Ubicaciones y horarios',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const BranchesScreen()),
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }



  Widget _buildManagementCard(
    BuildContext context, {
    required IconData icon,
    required Color color,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 4),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: Colors.grey.withOpacity(0.15)),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(20.0),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: color,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  icon,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 20),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: TextStyle(
                        color: Colors.grey[600],
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, color: Colors.grey, size: 20),
            ],
          ),
        ),
      ),
    );
  }
}
