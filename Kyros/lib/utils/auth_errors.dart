import 'package:supabase_flutter/supabase_flutter.dart';

class AuthErrorHandler {
  static String translate(dynamic error) {
    String message = error.toString();
    
    if (error is AuthException) {
      message = error.message;
    }

    // Normalización a minúsculas para facilitar la búsqueda
    final lowerMessage = message.toLowerCase();

    if (lowerMessage.contains('invalid login credentials')) {
      return 'Credenciales incorrectas. Verifica tu email y contraseña.';
    }
    if (lowerMessage.contains('user already registered')) {
      return 'Este email ya está registrado. Intenta iniciar sesión.';
    }
    if (lowerMessage.contains('password should be at least')) {
      return 'La contraseña es muy corta. Debe tener al menos 6 caracteres.';
    }
    if (lowerMessage.contains('popup_closed') || lowerMessage.contains('canceled')) {
      return 'Inicio de sesión cancelado por el usuario.';
    }
    if (lowerMessage.contains('network request failed') || lowerMessage.contains('connection error')) {
      return 'Error de conexión. Verifica tu acceso a internet.';
    }
    if (lowerMessage.contains('email not confirmed')) {
      return 'Tu email no ha sido confirmado. Revisa tu bandeja de entrada.';
    }
    if (lowerMessage.contains('redirect_uri_mismatch')) {
      return 'Error de configuración (URI Mismatch). Contacta al soporte.';
    }

    // Mensaje por defecto si no hay coincidencia específica, pero intentando limpiar un poco
    if (message.startsWith('AuthException(message:')) {
      return message.replaceAll('AuthException(message:', '').replaceAll(')', '').trim();
    }
    if (message.startsWith('Exception:')) {
      return message.replaceAll('Exception:', '').trim();
    }

    return 'Ocurrió un error: $message';
  }
}
