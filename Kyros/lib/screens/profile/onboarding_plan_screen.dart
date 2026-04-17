import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:intl/intl.dart';
import 'dart:math' as math;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:kyros/screens/auth/login_screen.dart';
import 'package:kyros/screens/profile/payment_success_screen.dart';

class OnboardingPlanScreen extends StatefulWidget {
  const OnboardingPlanScreen({super.key});

  @override
  State<OnboardingPlanScreen> createState() => _OnboardingPlanScreenState();
}

class _OnboardingPlanScreenState extends State<OnboardingPlanScreen> with TickerProviderStateMixin, WidgetsBindingObserver {
  late AnimationController _chromaticController;
  List<dynamic> _plans = [];
  int? _selectedPlanId;
  bool _loading = true;
  bool _processing = false;
  bool _trialRedeemed = false;
  bool _hasActiveSubscription = false;
  String? _errorMsg;
  String _userEmail = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    // 8-second cycle matches web CSS animation timing
    _chromaticController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    )..repeat();
    _loadInitialData();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _chromaticController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // When user returns from the browser after Stripe Checkout
    if (state == AppLifecycleState.resumed && !kIsWeb) {
      _checkPendingPayment();
    }
  }

  Future<void> _checkPendingPayment() async {
    final prefs = await SharedPreferences.getInstance();
    final pendingId = prefs.getInt('pending_plan_id');
    if (pendingId == null) return;

    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;

    // Show a loading indicator
    if (mounted) setState(() => _processing = true);

    try {
      // Activate the subscription
      final periodEnd = DateTime.now().add(const Duration(days: 30));
      await Supabase.instance.client.from('subscriptions').upsert({
        'user_id': user.id,
        'plan_id': pendingId,
        'status': 'active',
        'current_period_end': periodEnd.toIso8601String(),
        'updated_at': DateTime.now().toIso8601String(),
      }, onConflict: 'user_id');

      await prefs.remove('pending_plan_id');

      if (mounted) {
        setState(() => _hasActiveSubscription = true);
        // Find the plan name for the success screen
        String planName = 'Avanzado';
        try {
          final plan = _plans.firstWhere((p) => p['id'] == pendingId);
          planName = plan['name'] ?? 'Avanzado';
        } catch (_) {}
        
        // Show the beautiful native success screen
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          Navigator.of(context).pushReplacement(
            PageRouteBuilder(
              pageBuilder: (_, animation, __) => PaymentSuccessScreen(planName: planName),
              transitionsBuilder: (_, animation, __, child) {
                return FadeTransition(
                  opacity: CurvedAnimation(parent: animation, curve: Curves.easeOut),
                  child: child,
                );
              },
              transitionDuration: const Duration(milliseconds: 400),
            ),
          );
        });
      }
    } catch (e) {
      debugPrint('Error activating pending payment: $e');
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  Future<void> _loadInitialData() async {
    setState(() => _loading = true);
    final user = Supabase.instance.client.auth.currentUser;
    if (user != null) {
      if (mounted) setState(() => _userEmail = user.email ?? '');
      try {
        final subRes = await Supabase.instance.client
            .from('subscriptions')
            .select('trial_redeemed, status')
            .eq('user_id', user.id)
            .maybeSingle();
        if (subRes != null) {
          _trialRedeemed = subRes['trial_redeemed'] ?? false;
          final status = subRes['status'] ?? '';
          _hasActiveSubscription = status == 'active' || status == 'trialing';
        }

        if (kIsWeb && Uri.base.queryParameters['payment'] == 'success') {
          final prefs = await SharedPreferences.getInstance();
          final pendingId = prefs.getInt('pending_plan_id');
          if (pendingId != null) {
            final periodEnd = DateTime.now().add(const Duration(days: 30));
            await Supabase.instance.client.from('subscriptions').upsert({
              'user_id': user.id,
              'plan_id': pendingId,
              'status': 'active',
              'current_period_end': periodEnd.toIso8601String(),
              'updated_at': DateTime.now().toIso8601String(),
            }, onConflict: 'user_id');
            await prefs.remove('pending_plan_id');
            
            if (mounted) {
              setState(() => _hasActiveSubscription = true);
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (Navigator.canPop(context)) {
                  Navigator.pop(context, true);
                } else {
                  Navigator.pushReplacementNamed(context, '/home');
                }
              });
              return;
            }
          }
        }

        final plansRes = await Supabase.instance.client
            .from('plans')
            .select('*')
            .eq('active', true)
            .order('id');

        if (mounted) {
          setState(() {
            _plans = (plansRes as List).where((p) => p['code'] != 'free').toList();
            _plans.sort((a, b) => (a['price_mxn'] ?? 0).compareTo(b['price_mxn'] ?? 0));
            Map<String, dynamic>? basic;
            try {
              basic = _plans.firstWhere((p) => p['code'] == 'basic');
            } catch (_) {
              basic = null;
            }
            if (basic != null) _selectedPlanId = basic['id'];
            _loading = false;
          });
        }
      } catch (e) {
        if (mounted) setState(() => _loading = false);
      }
    }
  }

  Future<void> _activateTrial(int planId) async {
    setState(() => _processing = true);
    try {
      final user = Supabase.instance.client.auth.currentUser;
      final trialEnd = DateTime.now().add(const Duration(days: 15));
      await Supabase.instance.client.from('subscriptions').upsert({
        'user_id': user!.id,
        'plan_id': planId,
        'status': 'trialing',
        'current_period_end': trialEnd.toIso8601String(),
        'trial_redeemed': true,
        'updated_at': DateTime.now().toIso8601String(),
      }, onConflict: 'user_id');
      if (mounted) {
        if (Navigator.canPop(context)) {
          Navigator.pop(context, true);
        } else {
          Navigator.pushReplacementNamed(context, '/home');
        }
      }
    } catch (e) {
      if (mounted) setState(() => _processing = false);
    }
  }

  Future<void> _activatePaidPlan(int planId) async {
    setState(() => _processing = true);
    try {
      // Save pending plan for when user returns from payment
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt('pending_plan_id', planId);

      // Build success/cancel URLs
      String successUrl;
      String cancelUrl;

      if (kIsWeb) {
        successUrl = 'http://localhost:${Uri.base.port}/#/onboarding?payment=success';
        cancelUrl = 'http://localhost:${Uri.base.port}/#/onboarding?payment=cancelled';
      } else {
        // For mobile: use a simple web page that shows success message
        // The app will detect the return via lifecycle and activate the plan
        successUrl = 'https://wsnofgniiifuhqopqctm.supabase.co/functions/v1/payment-success';
        cancelUrl = 'https://wsnofgniiifuhqopqctm.supabase.co/functions/v1/payment-success?cancelled=true';
      }

      // Use the same create-checkout Edge Function as the web
      final res = await Supabase.instance.client.functions.invoke('create-checkout', body: {
        'plan_id': planId,
        'success_url': successUrl,
        'cancel_url': cancelUrl,
      });

      if (res.data != null && res.data['url'] != null) {
        final url = Uri.parse(res.data['url']);
        if (kIsWeb) {
          if (await canLaunchUrl(url)) {
            await launchUrl(url, mode: LaunchMode.externalApplication);
          }
        } else {
          // Open Stripe Checkout in an in-app browser overlay (not external Chrome)
          // This avoids the ugly redirect page — user just closes the overlay
          if (await canLaunchUrl(url)) {
            await launchUrl(url, mode: LaunchMode.inAppBrowserView);
          }
          // When user comes back from the browser, _handleAppResumed will activate the plan
        }
      } else {
        throw Exception(res.data?['error'] ?? 'Error al crear sesión de pago');
      }
    } catch (e) {
      debugPrint('Error payment: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: ${e.toString()}'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  // ──────────────────────────────────── MODAL ───────────────────────────────────
  void _showComparisonModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        height: MediaQuery.of(context).size.height * 0.9,
        decoration: const BoxDecoration(
          // Fondo oscuro exacto igual al modal de la web (#1D2430)
          color: Color(0xFF1D2430),
          borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            // Modal header — azul sólido igual que la web
            Container(
              padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 20),
              color: const Color(0xFF1976D2),
              child: Row(
                children: [
                  const Icon(Icons.info, color: Colors.white, size: 20),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text('Información de Planes',
                        style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                  ),
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: const Icon(Icons.close, color: Colors.white70, size: 20),
                  ),
                ],
              ),
            ),
            // Scrollable content
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Título sección tabla
                    Row(
                      children: [
                        const Icon(Icons.table_chart, color: Color(0xFF60A5FA), size: 20),
                        const SizedBox(width: 8),
                        const Text('Comparativa de Planes',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15, color: Colors.white)),
                      ],
                    ),
                    const SizedBox(height: 14),
                    _buildComparisonTable(),
                    const SizedBox(height: 24),
                    // "Todos los planes incluyen" — igual que la web (texto azul, no badges)
                    Row(
                      children: [
                        const Icon(Icons.verified, color: Color(0xFF10B981), size: 20),
                        const SizedBox(width: 8),
                        const Text('Todos los planes incluyen',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15, color: Colors.white)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    // Lista de items como la web: puntos + texto azul
                    _buildIncludedList(),
                    const SizedBox(height: 24),
                    // Botón Entendido
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: ElevatedButton(
                        onPressed: () => Navigator.pop(context),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF1976D2),
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          elevation: 0,
                        ),
                        child: const Text('Entendido', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildIncludedList() {
    const items = [
      'Sistema de reservas para clientes',
      'Gestión de servicios y empleados',
      'Calendario de citas en tiempo real',
      'Configuración de horarios',
      'Actualizaciones automáticas',
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: items.map((item) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('• ', style: TextStyle(color: Color(0xFF60A5FA), fontSize: 14, fontWeight: FontWeight.bold)),
            Flexible(
              child: Text(item,
                  style: const TextStyle(color: Color(0xFF60A5FA), fontSize: 13, fontWeight: FontWeight.w500)),
            ),
          ],
        ),
      )).toList(),
    );
  }


  Widget _buildComparisonTable() {
    return Container(
      decoration: BoxDecoration(
        // Fondo de la tarjeta tabla igual que la web (un poco más claro que el modal)
        color: const Color(0xFF252D3A),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white.withOpacity(0.06)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          _buildTableHeader(),
          _buildTableDataRow('Precio mensual', '\$349 MXN', '\$599 MXN', isPrice: true),
          _buildTableDataRow('Sucursales', '2', '6'),
          _buildTableDataRow('Empleados / suc.', '4', '8'),
          _buildTableDataRow('Gestión de servicios', 'check', 'check'),
          _buildTableDataRow('Calendario de citas', 'check', 'check'),
          _buildTableDataRow('Recepción de clientes', 'check', 'check'),
          _buildTableDataRow('Asistente IA (Bot)', 'close', 'check'),
          _buildTableDataRow('Soporte técnico', 'Estándar', 'Prioritario'),
          _buildTableDataRow('Estadísticas avanzadas', 'check', 'check'),
          _buildTableDataRow('Pagos con Stripe', 'check', 'check', isLast: true),
        ],
      ),
    );
  }

  Widget _buildTableHeader() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.04),
        border: Border(bottom: BorderSide(color: Colors.white.withOpacity(0.08))),
      ),
      child: Row(
        children: [
          const Expanded(
            flex: 4,
            child: Text('CARACTERÍSTICA',
                style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFF9CA3AF), letterSpacing: 0.8)),
          ),
          Expanded(
            flex: 3,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: const Color(0xFFBF8C2E).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Text('BÁSICO',
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFFE6B84D), letterSpacing: 0.6)),
              ),
            ),
          ),
          Expanded(
            flex: 3,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: const Color(0xFF3B82F6).withOpacity(0.15),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Text('AVANZADO',
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFF60A5FA), letterSpacing: 0.6)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTableDataRow(String feat, String basic, String advanced,
      {bool isLast = false, bool isPrice = false}) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
      decoration: BoxDecoration(
        border: isLast ? null : Border(bottom: BorderSide(color: Colors.white.withOpacity(0.05))),
      ),
      child: Row(
        children: [
          Expanded(
            flex: 4,
            child: Text(feat,
                style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: Color(0xFFD1D5DB))), // Gris claro sobre fondo oscuro
          ),
          Expanded(flex: 3, child: _buildCellWidget(basic, isPrice: isPrice)),
          Expanded(flex: 3, child: _buildCellWidget(advanced, isAdvanced: true, isPrice: isPrice)),
        ],
      ),
    );
  }

  Widget _buildCellWidget(String val, {bool isAdvanced = false, bool isPrice = false}) {
    if (val == 'check') {
      return Center(child: Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(color: const Color(0xFF10B981).withOpacity(0.15), shape: BoxShape.circle),
        child: const Icon(Icons.check_rounded, color: Color(0xFF10B981), size: 16),
      ));
    }
    if (val == 'close') {
      return Center(child: Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(color: Colors.red.withOpacity(0.15), shape: BoxShape.circle),
        child: const Icon(Icons.close_rounded, color: Color(0xFFEF4444), size: 16),
      ));
    }
    // Texto: color gris claro sobre fondo oscuro
    return Center(
      child: Text(
        val,
        textAlign: TextAlign.center,
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: Color(0xFF9CA3AF), // gris claro como la web
        ),
      ),
    );
  }

  Widget _buildIncludedBadge(String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFF3B82F6).withOpacity(0.08),
        borderRadius: BorderRadius.circular(50),
        border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.15)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.verified_rounded, color: Color(0xFF3B82F6), size: 14),
          const SizedBox(width: 6),
          Text(text, style: const TextStyle(fontSize: 12, color: Color(0xFF1E3A8A), fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  // ──────────────────────────────────── BUILD ───────────────────────────────────
  @override
  Widget build(BuildContext context) {
    // Forzar tema claro en onboarding igual que la web (applyTheme ignora dark mode)
    return Theme(
      data: ThemeData(
        brightness: Brightness.light,
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1976D2), brightness: Brightness.light),
        scaffoldBackgroundColor: const Color(0xFF111827),
        cardColor: const Color(0xFF1F2937),
      ),
      child: PopScope(
        canPop: _hasActiveSubscription,
        onPopInvoked: (didPop) async {
          if (didPop) return;
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Debes seleccionar un plan para continuar'),
              duration: Duration(seconds: 2),
            ),
          );
        },
        child: Scaffold(
          backgroundColor: const Color(0xFF111827),
          body: Column(
            children: [
              _buildHeader(),
              Expanded(
                child: _loading
                    ? const Center(child: CircularProgressIndicator(color: Color(0xFF3B82F6)))
                    : SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
                        child: Column(
                          children: [
                            // Compare button — igual al de la web
                            SizedBox(
                              width: double.infinity,
                              child: OutlinedButton.icon(
                                onPressed: _showComparisonModal,
                                icon: const Icon(Icons.info_outline, size: 18, color: Color(0xFF60A5FA)),
                                label: const Text('Comparar planes en detalle',
                                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: Color(0xFF60A5FA))),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: const Color(0xFF60A5FA),
                                  side: const BorderSide(color: Color(0xFF374151)),
                                  padding: const EdgeInsets.symmetric(vertical: 14),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                  backgroundColor: const Color(0xFF1F2937),
                                ),
                              ),
                            ),
                            const SizedBox(height: 20),
                            // Plan cards — siempre en Row como la web (2 columnas)
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: _plans
                                  .map((p) => Expanded(
                                        child: Padding(
                                          padding: const EdgeInsets.symmetric(horizontal: 6),
                                          child: _buildPlanCard(p),
                                        ),
                                      ))
                                  .toList(),
                            ),
                          ],
                        ),
                      ),
              ),
              _buildFooter(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(24, MediaQuery.of(context).padding.top + 16, 24, 28),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF0D47A1), Color(0xFF1976D2), Color(0xFF42A5F5)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Fila superior: título + botón cerrar
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Expanded(
                child: Text('Elige tu Plan',
                    style: TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800, letterSpacing: -0.5)),
              ),
              if (_hasActiveSubscription)
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close, color: Colors.white, size: 22),
                  style: IconButton.styleFrom(backgroundColor: Colors.white12, padding: EdgeInsets.zero),
                  constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text('Selecciona el plan que mejor se adapte a tu negocio',
              style: TextStyle(color: Colors.white.withOpacity(0.75), fontSize: 13)),
          // Email + Cambiar cuenta — igual que la web
          if (_userEmail.isNotEmpty) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: RichText(
                    text: TextSpan(
                      style: TextStyle(color: Colors.white.withOpacity(0.8), fontSize: 12),
                      children: [
                        const TextSpan(text: 'Suscripción para: '),
                        TextSpan(
                          text: _userEmail,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: () async {
                    await Supabase.instance.client.auth.signOut();
                    if (mounted) {
                      Navigator.of(context).pushAndRemoveUntil(
                        MaterialPageRoute(builder: (_) => const LoginScreen()),
                        (route) => false,
                      );
                    }
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Text('Cambiar cuenta',
                        style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildPlanCard(dynamic plan) {
    final isSelected = plan['id'] == _selectedPlanId;
    final planCode = plan['code'] ?? 'free';
    final name = plan['name'] ?? 'Plan';
    final price = plan['price_mxn'] ?? 0;
    final isTrialEligible = planCode == 'basic' && !_trialRedeemed;

    return GestureDetector(
      onTap: () => setState(() => _selectedPlanId = plan['id']),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        margin: const EdgeInsets.only(bottom: 16),
        decoration: BoxDecoration(
          color: const Color(0xFF1F2937),
          borderRadius: BorderRadius.circular(16),
          // Sin borde como la web — selección indicada por sombra
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.25),
              blurRadius: 8,
              offset: const Offset(0, 4),
            )
          ],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            _buildPlanBanner(planCode, name, price, isTrialEligible, isSelected),
            _buildPlanBody(plan),
          ],
        ),
      ),
    );
  }

  Widget _buildPlanBanner(String code, String name, dynamic price, bool isTrial, bool isSelected) {
    if (code == 'regular' || code == 'pro') {
      return AnimatedBuilder(
        animation: _chromaticController,
        builder: (context, child) {
          // Full sweep: t goes 0→1 linearly, mapped to a full background-position cycle
          // CSS: background-size: 300% 300%; animation moves from 0%→100%→0%
          // We replicate by shifting the gradient alignment across the full range
          final t = _chromaticController.value;
          // Full oscillation: 0 → 1 → 0
          final sweep = math.sin(t * math.pi) ;
          final begin = Alignment(-1.0 + sweep * 2.0, -0.5 + sweep * 0.5);
          final end = Alignment(1.0 + sweep * 2.0, 0.5 + sweep * 0.5);

          return Container(
            padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: const [
                  Color(0xFF1565C0),
                  Color(0xFF7C4DFF),
                  Color(0xFFE91E63),
                  Color(0xFFFF6F00),
                ],
                begin: begin,
                end: end,
                stops: const [0.0, 0.33, 0.66, 1.0],
              ),
            ),
            child: _buildBannerContent(name, price, isTrial, isSelected),
          );
        },
      );
    }

    Gradient gradient;
    if (code == 'basic') {
      gradient = const LinearGradient(
        colors: [Color(0xFFBF8C2E), Color(0xFFE6B84D), Color(0xFFD4A736)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );
    } else {
      gradient = const LinearGradient(
        colors: [Color(0xFF757575), Color(0xFF9E9E9E)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );
    }

    return Container(
      padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
      decoration: BoxDecoration(gradient: gradient),
      child: _buildBannerContent(name, price, isTrial, isSelected),
    );
  }

  Widget _buildBannerContent(String name, dynamic price, bool isTrial, bool isSelected) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Label superior como la web: solo el nombre del plan en mayúsculas
              Text(name.toUpperCase(),
                  style: TextStyle(color: Colors.white.withOpacity(0.75), fontSize: 9, fontWeight: FontWeight.bold, letterSpacing: 1.2)),
              const SizedBox(height: 6),
              if (isTrial) ...[
                Text('\$$price MXN', style: const TextStyle(color: Colors.white70, fontSize: 11, decoration: TextDecoration.lineThrough)),
                const Text('0 MXN / 15 días', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 11)),
              ] else ...[
                Text('\$$price MXN/mes',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 11)),
              ],
              const SizedBox(height: 4),
              Text(name, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold, height: 1.1)),
            ],
          ),
        ),
        if (isSelected)
          const Icon(Icons.check_circle, color: Colors.white, size: 22),
      ],
    );
  }

  Widget _buildPlanBody(dynamic plan) {
    final desc = plan['description'] ?? '';
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(desc, style: const TextStyle(color: Color(0xFF9CA3AF), fontSize: 12, fontWeight: FontWeight.w500)),
          const SizedBox(height: 10),
          _buildFeatRow('${plan['max_branches']} Sucursal${(plan['max_branches'] ?? 1) > 1 ? '(es)' : ''}'),
          _buildFeatRow('${plan['max_employees_per_branch']} Emp/suc'),
          if (plan['code'] == 'regular' || plan['code'] == 'pro')
            _buildFeatRow('Asistente IA'),
        ],
      ),
    );
  }

  Widget _buildFeatRow(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 7),
      child: Row(
        children: [
          const Icon(Icons.check, color: Color(0xFF10B981), size: 14),
          const SizedBox(width: 6),
          Flexible(child: Text(text, style: const TextStyle(fontSize: 12, color: Color(0xFF9CA3AF)))),
        ],
      ),
    );
  }

  Widget _buildFooter() {
    Map<String, dynamic>? selectedPlan;
    try {
      selectedPlan = _plans.firstWhere((p) => p['id'] == _selectedPlanId);
    } catch (_) {
      selectedPlan = null;
    }
    if (selectedPlan == null) return const SizedBox.shrink();

    final isTrial = selectedPlan['code'] == 'basic' && !_trialRedeemed;
    final buttonText = isTrial
        ? 'INICIAR PRUEBA DE 15 DÍAS'
        : 'CONTINUAR Y PAGAR \$${selectedPlan['price_mxn']} MXN';

    return Container(
      padding: EdgeInsets.fromLTRB(20, 14, 20, MediaQuery.of(context).padding.bottom + 16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.06), blurRadius: 20, offset: const Offset(0, -5))],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Total mensual', style: TextStyle(color: Color(0xFF6B7280), fontWeight: FontWeight.w500)),
              Text('\$${selectedPlan['price_mxn']} MXN',
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Color(0xFF3B82F6))),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            height: 54,
            child: ElevatedButton(
              onPressed: _processing
                  ? null
                  : () {
                      if (isTrial) {
                        _activateTrial(selectedPlan!['id']);
                      } else {
                        _activatePaidPlan(selectedPlan!['id']);
                      }
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF3B82F6),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                elevation: 0,
              ),
              child: _processing
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                    )
                  : Text(buttonText, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15, letterSpacing: 0.5)),
            ),
          ),
        ],
      ),
    );
  }
}
