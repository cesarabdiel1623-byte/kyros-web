import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_stripe/flutter_stripe.dart';
import 'package:kyros/screens/auth/login_screen.dart';
import 'package:kyros/screens/main_screen.dart';
import 'package:kyros/screens/splash/video_splash_screen.dart';
import 'package:kyros/screens/auth/register_screen.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:kyros/utils/theme_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await dotenv.load(fileName: ".env");
  await initializeDateFormatting('es_ES', null);
  
  // Initialize Stripe (native mobile only — not supported on web)
  if (!kIsWeb) {
    Stripe.publishableKey = 'pk_test_51T8oXu0zufE0gesxaHifXuGaORSRzNzXGlhHqFlJbzY3U1GsLBV81OVXFfNvLkbX2KxFV8S2AHiXLlPfqgSS0A9m00dGJg8YYX';
    await Stripe.instance.applySettings();
  }
  
  await Supabase.initialize(
    url: dotenv.env['SUPABASE_URL'] ?? '',
    anonKey: dotenv.env['SUPABASE_ANON_KEY'] ?? '',
  );

  await ThemeController.instance.init();

  // Enable edge-to-edge display (like WhatsApp)
  // The app draws behind the system navigation bar
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    systemNavigationBarColor: Colors.transparent,
    systemNavigationBarDividerColor: Colors.transparent,
  ));

  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: ThemeController.instance.themeMode,
      builder: (context, currentMode, child) {
        return MaterialApp(
          title: 'Kyros',
          debugShowCheckedModeBanner: false,
          themeMode: currentMode,
          theme: ThemeData(
            colorScheme: ColorScheme.fromSeed(
              seedColor: const Color(0xFF3B82F6),
              brightness: Brightness.light,
            ),
            useMaterial3: true,
          ),
          darkTheme: ThemeData(
            colorScheme: ColorScheme.fromSeed(
              seedColor: const Color(0xFF3B82F6),
              brightness: Brightness.dark,
              surface: const Color(0xFF151514),
              background: const Color(0xFF151514),
            ),
            scaffoldBackgroundColor: const Color(0xFF151514),
            appBarTheme: const AppBarTheme(
              backgroundColor: Color(0xFF1E1E1C),
              foregroundColor: Colors.white,
            ),
            bottomNavigationBarTheme: const BottomNavigationBarThemeData(
              backgroundColor: Color(0xFF1E1E1C),
              unselectedItemColor: Colors.grey,
              selectedItemColor: Color(0xFF3B82F6),
            ),
            useMaterial3: true,
          ),
          // Session-aware routing: if already logged in → splash → main
          // If not logged in → login screen
          home: _SessionRouter(),
          routes: {
            '/login': (context) => const LoginScreen(),
            '/register': (context) => const RegisterScreen(),
            '/home': (context) => const MainScreen(),
          },
        );
      },
    );
  }
}

/// Routes to VideoSplashScreen if session exists, LoginScreen otherwise.
/// This persists login across app restarts.
class _SessionRouter extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final session = Supabase.instance.client.auth.currentSession;
    if (session != null) {
      // User is already logged in → go to splash (handles subscription check)
      return const VideoSplashScreen();
    } else {
      // No session → login
      return const LoginScreen();
    }
  }
}
