import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  Future<void> _launchUrl(String urlString) async {
    final Uri url = Uri.parse(urlString);
    if (!await launchUrl(url, mode: LaunchMode.externalApplication)) {
      debugPrint('Could not launch $url');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Ayuda y Soporte'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16.0),
        children: [
          const Text(
            '¿Cómo podemos ayudarte?',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 24),
          
          // Contact Section
          Text(
            'CONTÁCTANOS',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: Colors.grey.shade500,
              letterSpacing: 1.2,
            ),
          ),
          const SizedBox(height: 8),
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: Colors.grey.withOpacity(0.12)),
            ),
            child: Column(
              children: [
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF25D366).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.chat, color: Color(0xFF25D366), size: 20),
                  ),
                  title: const Text('Soporte por WhatsApp', style: TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('Respuesta rápida', style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
                  trailing: Icon(Icons.chevron_right, color: Colors.grey.shade400),
                  onTap: () => _launchUrl('https://wa.me/521234567890'),
                ),
                Divider(height: 1, color: Colors.grey.withOpacity(0.1)),
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF3B82F6).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.email, color: Color(0xFF3B82F6), size: 20),
                  ),
                  title: const Text('Enviar un Correo', style: TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('soporte@kyros.app', style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
                  trailing: Icon(Icons.chevron_right, color: Colors.grey.shade400),
                  onTap: () => _launchUrl('mailto:soporte@kyros.app'),
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 32),
          
          // FAQ Section
          Text(
            'PREGUNTAS FRECUENTES',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: Colors.grey.shade500,
              letterSpacing: 1.2,
            ),
          ),
          const SizedBox(height: 8),
          _buildFaqItem('¿Cómo cambio mi contraseña?', 'Por seguridad, actualmente debes cerrar sesión y usar la opción "¿Olvidaste tu contraseña?" en la pantalla de inicio.'),
          _buildFaqItem('¿Cómo agrego un empleado?', 'Ve a la sección "Gestión" en el menú inferior, selecciona "Empleados" y toca el botón "+" en la esquina superior derecha.'),
          _buildFaqItem('¿Puedo tener múltiples sucursales?', 'Sí, desde la sección "Gestión" > "Sucursales" puedes administrar todas tus ubicaciones.'),
          
          const SizedBox(height: 32),
          
          // App Info
          Center(
            child: Column(
              children: [
                Image.asset(
                  'assets/images/logo.png',
                  height: 60,
                  errorBuilder: (context, error, stackTrace) => const Icon(Icons.cut, size: 60, color: Colors.grey),
                ),
                const SizedBox(height: 8),
                const Text('Kyros App', style: TextStyle(fontWeight: FontWeight.bold)),
                Text('Versión 1.0.0', style: TextStyle(color: Colors.grey[600], fontSize: 12)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFaqItem(String question, String answer) {
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Colors.grey.withOpacity(0.12)),
      ),
      child: ExpansionTile(
        title: Text(
          question,
          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
        ),
        iconColor: const Color(0xFF3B82F6),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Text(
              answer,
              style: TextStyle(color: Colors.grey.shade500, height: 1.5, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
