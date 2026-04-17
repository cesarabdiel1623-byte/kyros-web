import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart' as google_sign_in_lib;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/screens/splash/video_splash_screen.dart';
import 'package:kyros/utils/auth_errors.dart';
import 'package:shared_preferences/shared_preferences.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> with SingleTickerProviderStateMixin {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();
  bool _isLoading = false;
  bool _obscurePassword = true;
  bool _emailFocused = false;
  bool _passwordFocused = false;

  late final StreamSubscription<AuthState> _authSubscription;
  late final AnimationController _animController;
  late final Animation<double> _fadeAnim;
  late final Animation<Offset> _slideUpAnim;
  late final Animation<Offset> _slideDownAnim;

  static const _blue = Color(0xFF1976D2);
  static const _greyBg = Color(0xFFF5F5F5);

  @override
  void initState() {
    super.initState();

    _animController = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));
    _fadeAnim = CurvedAnimation(parent: _animController, curve: Curves.easeOut);
    _slideUpAnim = Tween<Offset>(begin: const Offset(0, 0.25), end: Offset.zero)
        .animate(CurvedAnimation(parent: _animController, curve: Curves.easeOut));
    _slideDownAnim = Tween<Offset>(begin: const Offset(0, -0.25), end: Offset.zero)
        .animate(CurvedAnimation(parent: _animController, curve: Curves.easeOut));
    _animController.forward();

    _emailFocus.addListener(() => setState(() => _emailFocused = _emailFocus.hasFocus));
    _passwordFocus.addListener(() => setState(() => _passwordFocused = _passwordFocus.hasFocus));

    // Auth state listener — navigation is handled by _signIn() AFTER role is saved
    // to avoid double-splash. Keep this only for externally triggered auth (e.g. deep links).
    _authSubscription = Supabase.instance.client.auth.onAuthStateChange.listen((data) {
      // intentionally no navigation here — _signIn() handles it
    });
  }

  // ────── Sign-in logic (unchanged) ──────

  Future<void> _signIn() async {
    setState(() => _isLoading = true);
    try {
      await Supabase.instance.client.auth.signInWithPassword(
        email: _emailController.text.trim(),
        password: _passwordController.text.trim(),
      );

      // Detect role (same as web: user_profiles.rol)
      final user = Supabase.instance.client.auth.currentUser;
      if (user != null) {
        final prefs = await SharedPreferences.getInstance();
        try {
          final profile = await Supabase.instance.client
              .from('user_profiles')
              .select('rol, branch_id, owner_id')
              .eq('id', user.id)
              .maybeSingle();
          if (profile != null && profile['rol'] == 'sucursal') {
            await prefs.setString('userRole', 'sucursal');
            await prefs.setString('branchId', (profile['branch_id'] ?? '').toString());
            await prefs.setString('ownerId', (profile['owner_id'] ?? '').toString());
          } else {
            await prefs.setString('userRole', 'dueno');
            await prefs.remove('branchId');
            await prefs.remove('ownerId');
          }
        } catch (_) {
          await prefs.setString('userRole', 'dueno');
        }
      }

      if (mounted) {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const VideoSplashScreen()));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(AuthErrorHandler.translate(error)),
          backgroundColor: Theme.of(context).colorScheme.error,
        ));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _googleSignIn() async {
    setState(() => _isLoading = true);
    try {
      if (kIsWeb) {
        await Supabase.instance.client.auth.signInWithOAuth(
          OAuthProvider.google,
          redirectTo: 'http://localhost:3000',
        );
        return;
      }

      // Android Client ID (registered in Google Cloud Console with SHA-1 debug fingerprint)
      const androidClientId = '75792946228-h9ioqthop9mlaslbtpoqdlnaj3i3ldb0.apps.googleusercontent.com';
      const webClientId = '75792946228-vl1nppsaedctipa7fons1iov9ndp3fen.apps.googleusercontent.com';
      final googleSignIn = google_sign_in_lib.GoogleSignIn(
        clientId: androidClientId,
        serverClientId: webClientId,
      );
      try { await googleSignIn.signOut(); } catch (_) {}

      final googleUser = await googleSignIn.signIn();
      final googleAuth = await googleUser?.authentication;
      final accessToken = googleAuth?.accessToken;
      final idToken = googleAuth?.idToken;

      if (accessToken == null) throw 'No se encontró el Access Token.';
      if (idToken == null) throw 'No se encontró el ID Token.';

      await Supabase.instance.client.auth.signInWithIdToken(
        provider: OAuthProvider.google,
        idToken: idToken,
        accessToken: accessToken,
      );

      if (mounted) {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const VideoSplashScreen()));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(AuthErrorHandler.translate(error)),
          backgroundColor: Theme.of(context).colorScheme.error,
        ));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _resetPassword(BuildContext context) async {
    final email = _emailController.text.trim();
    if (email.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Por favor ingresa tu correo para recuperar la contraseña')),
      );
      return;
    }
    setState(() => _isLoading = true);
    try {
      await Supabase.instance.client.auth.resetPasswordForEmail(email);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correo de recuperación enviado. Revisa tu bandeja de entrada.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Error al enviar correo: ${error.toString()}'),
          backgroundColor: Theme.of(context).colorScheme.error,
        ));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  void dispose() {
    _authSubscription.cancel();
    _emailController.dispose();
    _passwordController.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    _animController.dispose();
    super.dispose();
  }

  // ────── UI ──────

  @override
  Widget build(BuildContext context) {
    // Forzar tema claro en login: la web nunca aplica dark-mode a la pantalla de login
    return Theme(
      data: ThemeData(
        brightness: Brightness.light,
        colorScheme: ColorScheme.fromSeed(seedColor: _blue, brightness: Brightness.light),
        scaffoldBackgroundColor: _greyBg,
      ),
      child: Scaffold(
        backgroundColor: _greyBg,
        body: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(20, MediaQuery.of(context).padding.top + 32, 20, 32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // ── Logo section (slides down on entry) ──
                  SlideTransition(
                    position: _slideDownAnim,
                    child: FadeTransition(
                      opacity: _fadeAnim,
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(20),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(24),
                              boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.07), blurRadius: 20, offset: const Offset(0, 4))],
                            ),
                            child: Image.asset('assets/images/logo.png', height: 80, width: 80, fit: BoxFit.contain),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 36),

                  // ── Form card (slides up on entry) ──
                  SlideTransition(
                    position: _slideUpAnim,
                    child: FadeTransition(
                      opacity: _fadeAnim,
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(28),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.06), blurRadius: 24, offset: const Offset(0, 8))],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Email input
                            _buildInput(
                              controller: _emailController,
                              focusNode: _emailFocus,
                              isFocused: _emailFocused,
                              hint: 'Correo electrónico',
                              icon: Icons.email_outlined,
                              keyboardType: TextInputType.emailAddress,
                              onSubmit: () => FocusScope.of(context).requestFocus(_passwordFocus),
                            ),
                            const SizedBox(height: 16),

                            // Password input
                            _buildInput(
                              controller: _passwordController,
                              focusNode: _passwordFocus,
                              isFocused: _passwordFocused,
                              hint: 'Contraseña',
                              icon: Icons.lock_outline,
                              obscure: _obscurePassword,
                              suffix: IconButton(
                                onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                                icon: Icon(
                                  _obscurePassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                                  color: Colors.grey,
                                  size: 20,
                                ),
                              ),
                              onSubmit: _isLoading ? null : _signIn,
                            ),

                            // Forgot password
                            Align(
                              alignment: Alignment.centerRight,
                              child: TextButton(
                                onPressed: () => _resetPassword(context),
                                style: TextButton.styleFrom(
                                  foregroundColor: _blue,
                                  padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 8),
                                ),
                                child: const Text('¿Olvidaste tu contraseña?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                              ),
                            ),
                            const SizedBox(height: 8),

                            // Primary button
                            SizedBox(
                              height: 52,
                              child: ElevatedButton(
                                onPressed: _isLoading ? null : _signIn,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: _blue,
                                  foregroundColor: Colors.white,
                                  disabledBackgroundColor: _blue.withOpacity(0.6),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                                  elevation: 0,
                                ),
                                child: _isLoading
                                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                                    : const Text('INICIAR SESIÓN', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15, letterSpacing: 1)),
                              ),
                            ),
                            const SizedBox(height: 20),

                            // Divider "O"
                            Row(
                              children: [
                                Expanded(child: Divider(color: Colors.grey.withOpacity(0.3), thickness: 1)),
                                Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 12),
                                  child: Text('O', style: TextStyle(color: Colors.grey.shade400, fontSize: 13)),
                                ),
                                Expanded(child: Divider(color: Colors.grey.withOpacity(0.3), thickness: 1)),
                              ],
                            ),
                            const SizedBox(height: 20),

                            // Google button
                            SizedBox(
                              height: 52,
                              child: OutlinedButton(
                                onPressed: _isLoading ? null : _googleSignIn,
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: const Color(0xFF424242),
                                  side: BorderSide(color: Colors.grey.withOpacity(0.35)),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                                ),
                                child: const Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Text('G', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFFDB4437))),
                                    SizedBox(width: 10),
                                    Text('Iniciar sesión con Google', style: TextStyle(fontWeight: FontWeight.w500, fontSize: 14)),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 24),

                            // Register link
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Text('¿No tienes cuenta? ', style: TextStyle(color: Color(0xFF757575), fontSize: 14)),
                                GestureDetector(
                                  onTap: () => Navigator.pushNamed(context, '/register'),
                                  child: const Text('Regístrate aquí',
                                      style: TextStyle(color: _blue, fontWeight: FontWeight.bold, fontSize: 14)),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildInput({
    required TextEditingController controller,
    required FocusNode focusNode,
    required bool isFocused,
    required String hint,
    required IconData icon,
    bool obscure = false,
    TextInputType keyboardType = TextInputType.text,
    Widget? suffix,
    VoidCallback? onSubmit,
  }) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 200),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isFocused ? _blue : const Color(0xFFE0E0E0),
          width: isFocused ? 1.6 : 1,
        ),
        boxShadow: isFocused
            ? [BoxShadow(color: _blue.withOpacity(0.1), blurRadius: 8, offset: const Offset(0, 2))]
            : [],
        color: isFocused ? Colors.white : const Color(0xFFFAFAFA),
      ),
      child: TextField(
        controller: controller,
        focusNode: focusNode,
        obscureText: obscure,
        keyboardType: keyboardType,
        style: const TextStyle(fontSize: 15),
        onSubmitted: onSubmit != null ? (_) => onSubmit() : null,
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: const TextStyle(color: Color(0xFF9E9E9E), fontSize: 15),
          prefixIcon: Icon(icon, color: isFocused ? _blue : const Color(0xFF9E9E9E), size: 20),
          suffixIcon: suffix,
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(vertical: 16),
        ),
      ),
    );
  }
}
