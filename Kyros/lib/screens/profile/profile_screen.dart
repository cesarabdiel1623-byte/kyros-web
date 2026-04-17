import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/screens/profile/account_settings_screen.dart';
import 'package:kyros/screens/profile/help_support_screen.dart';
import 'package:kyros/screens/profile/onboarding_plan_screen.dart';
import 'package:kyros/utils/theme_controller.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ProfileScreen extends StatefulWidget {
  final bool isBranchUser;
  const ProfileScreen({super.key, this.isBranchUser = false});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> with TickerProviderStateMixin {
  late AnimationController _chromaticController;
  String? _avatarUrl;
  String _fullName = 'Cargando...';
  String _email = '';
  String _businessName = 'Barbería Kyros';
  Map<String, dynamic>? _subscription;
  bool _loadingSubscription = false;
  String _branchName = '';
  bool _isReady = false;

  // Mercado Pago variables
  bool _showMpConfig = false;
  bool _enableMpPayments = false;
  String _mpAccessToken = '';
  bool _isSavingMp = false;
  String? _businessId;
  RealtimeChannel? _mpRealtimeChannel;

  @override
  void initState() {
    super.initState();
    _chromaticController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 4),
    )..repeat(reverse: true);
    _loadUserProfile();
    if (!widget.isBranchUser) {
      _loadSubscription();
      _loadMpConfig().then((_) => _subscribeToMpChanges());
    } else {
      _loadBranchName();
      _isReady = true; // Branch users don't need subscription check
    }
  }

  @override
  void didUpdateWidget(ProfileScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Handle transition false → true (happens when MainScreen finishes async role detection)
    if (widget.isBranchUser && !oldWidget.isBranchUser) {
      setState(() {
        _subscription = null;
        _loadingSubscription = false;
        _isReady = true;
      });
      _mpRealtimeChannel?.unsubscribe();
      _loadBranchName();
    } else if (!widget.isBranchUser && oldWidget.isBranchUser) {
      _loadSubscription();
      _loadMpConfig().then((_) => _subscribeToMpChanges());
    }
  }

  void _subscribeToMpChanges() {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;
    _mpRealtimeChannel?.unsubscribe();
    _mpRealtimeChannel = Supabase.instance.client
        .channel('mp-sync-${user.id}')
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'branches',
          callback: (payload) {
            final newRecord = payload.newRecord;
            // Only react if the changed branch belongs to this user
            if (newRecord['user_id'] == user.id) {
              _loadMpConfig();
            }
          },
        )
        .subscribe();
  }

  Future<void> _loadSubscription() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;
    setState(() => _loadingSubscription = true);
    try {
      final res = await Supabase.instance.client
          .from('subscriptions')
          .select('*, plans(*)')
          .eq('user_id', user.id)
          .maybeSingle();

      if (mounted) {
        if (res != null) {
          final expiryStr = res['current_period_end'] ?? res['trial_end'];
          if (expiryStr != null) {
            final expiry = DateTime.parse(expiryStr);
            if (DateTime.now().isAfter(expiry)) {
              if (mounted) {
                setState(() {
                  _subscription = null;
                  _loadingSubscription = false;
                  _isReady = true;
                });
              }
              return;
            }
          }
        }
        setState(() => _subscription = res);
      }
    } catch (_) {}
    if (mounted) {
      setState(() {
        _loadingSubscription = false;
        _isReady = true;
      });
    }
  }

  Future<void> _loadBranchName() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;

    try {
      // Direct join: user_profiles → branches
      final res = await Supabase.instance.client
          .from('user_profiles')
          .select('branch_id, branches(id, name)')
          .eq('id', user.id)
          .maybeSingle();

      debugPrint('[BranchProfile] user_profiles result: $res');

      if (res != null && res['branches'] != null) {
        final name = (res['branches']['name'] ?? '').toString();
        debugPrint('[BranchProfile] Branch name found: $name');
        final bid = (res['branch_id'] ?? '').toString();
        // Cache for other screens
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('branchId', bid);
        if (mounted) setState(() => _branchName = name);
      } else {
        debugPrint('[BranchProfile] No branches data in result');
      }
    } catch (e) {
      debugPrint('[BranchProfile] Error loading branch name: $e');
    }
  }

  Future<void> _loadUserProfile() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user != null) {
      String? avatarUrl = user.userMetadata?['avatar_url'] ?? 
                          user.userMetadata?['picture'] ?? 
                          user.userMetadata?['photo_url'];
      
      // Attempt recovery if no avatar URL but user might have uploaded one
      if (avatarUrl == null) {
        try {
          final List<FileObject> objects = await Supabase.instance.client
              .storage
              .from('avatars')
              .list(path: user.id);
          
          if (objects.isNotEmpty) {
            // Look for profile.*
            final profileImage = objects.firstWhere(
              (element) => element.name.startsWith('profile.'),
              orElse: () => objects.first, // Fallback to first file if no profile.* match
            );
            
            if (profileImage.name.isNotEmpty) {
               final publicUrl = Supabase.instance.client
                  .storage
                  .from('avatars')
                  .getPublicUrl('${user.id}/${profileImage.name}');
               
               // Self-heal: Update metadata
               await Supabase.instance.client.auth.updateUser(
                 UserAttributes(data: {'avatar_url': publicUrl}),
               );
               avatarUrl = publicUrl;
            }
          }
        } catch (e) {
          debugPrint('Error recovering avatar: $e');
        }
      }

      if (mounted) {
        setState(() {
          _email = user.email ?? '';
          _fullName = user.userMetadata?['full_name'] ?? user.userMetadata?['name'] ?? (widget.isBranchUser ? 'Operador' : 'Usuario');
          _avatarUrl = avatarUrl;
          _businessName = user.userMetadata?['business_name'] ?? 'Barbería Kyros';
        });
      }
    }
  }

  Future<void> _signOut() async {
    // Clear branch user context (same as web: localStorage cleanup)
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('userRole');
    await prefs.remove('branchId');
    await prefs.remove('ownerId');
    await Supabase.instance.client.auth.signOut();
    if (mounted) {
      Navigator.of(context).pushReplacementNamed('/login');
    }
  }

  Future<void> _loadMpConfig() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;
    try {
      // Load ALL branches to find the one with token
      final results = await Supabase.instance.client
          .from('branches')
          .select('id, enable_mp_payments, mp_access_token')
          .eq('user_id', user.id);

      final branches = results as List;
      if (branches.isNotEmpty && mounted) {
        // Find the branch that has a token, or fall back to first
        final withToken = branches.firstWhere(
          (b) => b['mp_access_token'] != null && (b['mp_access_token'] as String).isNotEmpty,
          orElse: () => branches[0],
        );
        final enabled = branches.any((b) => b['enable_mp_payments'] == true);
        setState(() {
          _businessId = withToken['id'].toString();
          _enableMpPayments = enabled;
          _mpAccessToken = (withToken['mp_access_token'] ?? '') as String;
        });
      }
    } catch (e) {
      debugPrint('[MP] Error loading config: $e');
    }
  }

  Future<void> _saveMpConfig({bool showFeedback = true}) async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) {
      if (mounted && showFeedback) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Row(children: [Icon(Icons.warning, color: Colors.orange), SizedBox(width: 8), Text('Aviso')]),
            content: const Text('No hay sesión activa.'),
            actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Ok'))],
          ),
        );
      }
      return;
    }

    setState(() => _isSavingMp = true);
    try {
      // Update ALL branches of this owner at once
      await Supabase.instance.client.from('branches').update({
        'enable_mp_payments': _enableMpPayments,
        'mp_access_token': _mpAccessToken,
      }).eq('user_id', user.id);

      if (mounted && showFeedback) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Row(children: [
              Icon(Icons.check_circle, color: Colors.green),
              SizedBox(width: 8),
              Text('¡Guardado!'),
            ]),
            content: const Text('Configuración guardada en todas tus sucursales.'),
            actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Ok'))],
          ),
        );
      }
    } catch (e) {
      if (mounted && showFeedback) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Row(children: [
              Icon(Icons.error, color: Colors.red),
              SizedBox(width: 8),
              Text('Error'),
            ]),
            content: Text('Error al guardar: $e'),
            actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Ok'))],
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isSavingMp = false);
    }
  }

  @override
  void dispose() {
    _mpRealtimeChannel?.unsubscribe();
    _chromaticController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_isReady) {
      return Scaffold(
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const CircularProgressIndicator(),
              const SizedBox(height: 16),
              Text('Verificando acceso...', style: TextStyle(color: Colors.grey[600], fontSize: 14)),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            children: [
              const SizedBox(height: 20),
              // Avatar with Shadow and Border
              Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.1),
                      blurRadius: 10,
                      offset: const Offset(0, 5),
                    ),
                  ],
                ),
                child: CircleAvatar(
                  radius: 60,
                  backgroundColor: Theme.of(context).colorScheme.surfaceVariant,
                  backgroundImage: _avatarUrl != null ? NetworkImage(_avatarUrl!) : null,
                  child: _avatarUrl == null
                      ? Text(
                          _fullName.isNotEmpty ? _fullName[0].toUpperCase() : 'U',
                          style: TextStyle(
                            fontSize: 48,
                            color: Theme.of(context).colorScheme.primary,
                            fontWeight: FontWeight.bold,
                          ),
                        )
                      : null,
                ),
              ),
              const SizedBox(height: 24),
              Text(
                _fullName,
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                _email,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Colors.grey[600],
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primaryContainer.withOpacity(0.5),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (widget.isBranchUser)
                      const Padding(
                        padding: EdgeInsets.only(right: 6),
                        child: Icon(Icons.store, size: 16),
                      ),
                    Text(
                      widget.isBranchUser ? 'Sucursal: $_branchName' : _businessName,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 32),
              
              // Settings: solo para dueños (same as web profile.component.ts:34)
              if (!widget.isBranchUser)
                _buildProfileOption(
                  context,
                  icon: Icons.settings,
                  title: 'Configuración de Cuenta',
                  subtitle: 'Datos personales y del negocio',
                  onTap: () async {
                    await Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const AccountSettingsScreen()),
                    );
                    _loadUserProfile(); // Always reload to catch photo changes
                  },
                ),
              _buildProfileOption(
                context,
                icon: Icons.help_outline,
                title: 'Ayuda y Soporte',
                subtitle: 'Centro de ayuda y contacto',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const HelpSupportScreen()),
                  );
                },
              ),
              if (!widget.isBranchUser) ...[
                const SizedBox(height: 12),
                _buildMpSettingsSection(),
              ],
              const SizedBox(height: 12),
              ValueListenableBuilder<ThemeMode>(
                valueListenable: ThemeController.instance.themeMode,
                builder: (context, currentMode, _) {
                  final isDark = currentMode == ThemeMode.dark;
                  return _buildProfileToggle(
                    context,
                    icon: isDark ? Icons.dark_mode : Icons.light_mode,
                    title: 'Modo Oscuro',
                    subtitle: 'Apariencia de la aplicación',
                    value: isDark,
                    onChanged: (value) {
                      ThemeController.instance.toggleTheme();
                    },
                  );
                },
              ),
              if (!widget.isBranchUser) ...[
                const SizedBox(height: 32),
                _buildSubscriptionSection(),
              ],
              const SizedBox(height: 48),
              
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _signOut,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFE11D48),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
                    elevation: 0,
                  ),
                  icon: const Icon(Icons.logout),
                  label: const Text('Cerrar Sesión', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMpSettingsSection() {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
      ),
      child: Column(
        children: [
          InkWell(
            onTap: () => setState(() => _showMpConfig = !_showMpConfig),
            borderRadius: BorderRadius.circular(16),
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primaryContainer.withOpacity(0.3),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.payments, color: Theme.of(context).colorScheme.primary, size: 24),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Pagos con Mercado Pago', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                        Text('Configura el cobro mediante links', style: TextStyle(color: Colors.grey[600], fontSize: 13)),
                      ],
                    ),
                  ),
                  Icon(_showMpConfig ? Icons.expand_less : Icons.expand_more, color: Colors.grey),
                ],
              ),
            ),
          ),
          if (_showMpConfig)
            Padding(
              padding: const EdgeInsets.only(left: 16, right: 16, bottom: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Divider(),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Habilitar cobros', style: TextStyle(fontWeight: FontWeight.w500)),
                      Switch(
                        value: _enableMpPayments,
                        onChanged: (val) {
                          setState(() => _enableMpPayments = val);
                          _saveMpConfig(showFeedback: false);
                        },
                        activeColor: const Color(0xFF0288D1),
                      ),
                    ],
                  ),
                  if (_enableMpPayments) ...[
                    const SizedBox(height: 12),
                    Text('Tu Access Token de MercadoPago', style: TextStyle(fontSize: 12, color: Colors.grey[700])),
                    const SizedBox(height: 8),
                    TextFormField(
                      initialValue: _mpAccessToken,
                      obscureText: true,
                      decoration: InputDecoration(
                        hintText: 'Pega aquí tu Access Token...',
                        prefixIcon: const Icon(Icons.key, color: Colors.grey),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                      ),
                      onChanged: (val) => _mpAccessToken = val,
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _isSavingMp ? null : _saveMpConfig,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF0288D1),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        child: _isSavingMp
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : const Text('Guardar Token', style: TextStyle(fontWeight: FontWeight.bold)),
                      ),
                    ),
                  ]
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildSubscriptionSection() {
    if (_loadingSubscription) {
      return const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator()));
    }

    if (_subscription == null || _subscription!['status'] == 'canceled') {
      return Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.grey.withOpacity(0.1)),
        ),
        child: Column(
          children: [
            const Row(
              children: [
                Icon(Icons.credit_card, size: 16, color: Colors.grey),
                SizedBox(width: 8),
                Text('Tu Suscripción', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
              ],
            ),
            const SizedBox(height: 8),
            const Text('Aún no tienes un plan activo.', style: TextStyle(color: Colors.grey, fontSize: 12)),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              height: 36,
              child: ElevatedButton.icon(
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (context) => const OnboardingPlanScreen()),
                  ).then((value) {
                    if (value == true) _loadSubscription();
                  });
                }, 
                icon: const Icon(Icons.rocket_launch, size: 14),
                label: const Text('Elegir un Plan', style: TextStyle(fontSize: 12)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF3B82F6),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                  padding: EdgeInsets.zero,
                ),
              ),
            ),
          ],
        ),
      );
    }

    final plan = _subscription!['plans'];
    final planName = plan['name'] ?? 'Sin plan';
    final planCode = plan['code'] ?? 'free';
    
    // Gradiente exacto de la web:
    Gradient gradient;
    if (planCode == 'basic') {
      // Web: linear-gradient(135deg, #bf8c2e, #e6b84d, #d4a736)
      gradient = const LinearGradient(
        colors: [Color(0xFFBF8C2E), Color(0xFFE6B84D), Color(0xFFD4A736)],
        stops: [0.0, 0.5, 1.0],
        begin: Alignment(-1.0, -1.0), // 135deg
        end: Alignment(1.0, 1.0),
      );
    } else if (planCode == 'regular' || planCode == 'pro') {
      gradient = const LinearGradient(colors: [Color(0xFF1565C0), Color(0xFF7C4DFF), Color(0xFFE91E63), Color(0xFFFF6F00)], begin: Alignment.topLeft, end: Alignment.bottomRight);
    } else {
      gradient = const LinearGradient(colors: [Color(0xFF757575), Color(0xFF9E9E9E)], begin: Alignment.topLeft, end: Alignment.bottomRight);
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Icon(Icons.credit_card, size: 16, color: Colors.grey),
            SizedBox(width: 8),
            Text('Tu Suscripción', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
          ],
        ),
        const SizedBox(height: 12),
        if (planCode == 'regular' || planCode == 'pro')
          AnimatedBuilder(
            animation: _chromaticController,
            builder: (context, child) {
              final t = _chromaticController.value;
              // Replica exacta del CSS web:
              // background: linear-gradient(135deg, #1565c0, #7c4dff, #e91e63, #ff6f00)
              // background-size: 300% 300%;
              // animation: 0%→100%→0% background-position
              // Simulamos el barrido moviendo begin/end a través de colores extendidos
              final sweepX = -1.0 + t * 4.0; // de -1 a 3 (barrido amplio)
              return Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: const [
                      Color(0xFF1565C0), // Azul oscuro
                      Color(0xFF7C4DFF), // Violeta
                      Color(0xFFE91E63), // Rosa
                      Color(0xFFFF6F00), // Naranja
                      Color(0xFFE91E63), // Rosa (vuelta)
                      Color(0xFF7C4DFF), // Violeta (vuelta)
                      Color(0xFF1565C0), // Azul (vuelta)
                    ],
                    stops: const [0.0, 0.167, 0.333, 0.5, 0.667, 0.833, 1.0],
                    begin: Alignment(sweepX - 1.5, -0.5),
                    end: Alignment(sweepX + 0.5, 1.0),
                  ),
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF7C4DFF).withOpacity(0.35),
                      blurRadius: 20,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: _buildSubscriptionBannerContent(planName),
              );
            },
          )
        else
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              gradient: gradient,
              borderRadius: BorderRadius.circular(12),
              boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.1), blurRadius: 10, offset: const Offset(0, 4))],
            ),
            child: _buildSubscriptionBannerContent(planName),
          ),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          childAspectRatio: 7,
          children: [
            _buildFeatureItem('${plan['max_branches']} Sucursales'),
            _buildFeatureItem('${plan['max_employees_per_branch']} Emp. por suc.'),
            _buildFeatureItem('Calendario de citas'),
            _buildFeatureItem('Gestión de servicios'),
          ],
        ),
        if (planCode != 'regular' && planCode != 'pro') ...[
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (context) => const OnboardingPlanScreen()),
                ).then((value) {
                  if (value == true) _loadSubscription();
                });
              },
              icon: const Icon(Icons.swap_horiz, size: 16),
              label: const Text('Actualizar Plan', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF1976D2),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                elevation: 0,
              ),
            ),
          ),
        ],
        if (planCode != 'free') ...[
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _cancelPlan,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFE11D48),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                elevation: 0,
              ),
              child: const Text('Finalizar Plan Actual', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSubscriptionBannerContent(String planName) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('PLAN ACTUAL', style: TextStyle(color: Colors.white.withOpacity(0.8), fontSize: 8, fontWeight: FontWeight.bold, letterSpacing: 1)),
        const SizedBox(height: 2),
        Text(planName, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
        if (_getExpiryMessage().isNotEmpty) ...[
          const SizedBox(height: 4),
          Container(
            padding: const EdgeInsets.only(top: 4),
            decoration: BoxDecoration(border: Border(top: BorderSide(color: Colors.white.withOpacity(0.2)))),
            child: Text(_getExpiryMessage(), style: TextStyle(color: Colors.white.withOpacity(0.9), fontSize: 9, fontWeight: FontWeight.w600)),
          ),
        ],
      ],
    );
  }

  Widget _buildFeatureItem(String text) {
    return Row(
      children: [
        const Icon(Icons.check_circle, color: Color(0xFF10B981), size: 16),
        const SizedBox(width: 6),
        Expanded(child: Text(text, style: const TextStyle(fontSize: 12, color: Colors.grey), maxLines: 1, overflow: TextOverflow.ellipsis)),
      ],
    );
  }

  Future<void> _cancelPlan() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Cancelar suscripción?'),
        content: const Text('¿Estás seguro de que deseas cancelar tu suscripción actual? Perderás los beneficios de tu plan.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Volver')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Cancelar Plan'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        await Supabase.instance.client
            .from('subscriptions')
            .update({'status': 'canceled', 'updated_at': DateTime.now().toIso8601String()})
            .eq('id', _subscription!['id']);
        _loadSubscription();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Suscripción cancelada correctamente.')));
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Error al cancelar la suscripción.')));
        }
      }
    }
  }

  String _getExpiryMessage() {
    if (_subscription == null) return '';
    final dateStr = _subscription!['status'] == 'trialing' 
        ? _subscription!['trial_end'] 
        : _subscription!['current_period_end'];
    
    if (dateStr == null) return '';
    
    try {
      final date = DateTime.parse(dateStr);
      final formattedDate = DateFormat('d \'de\' MMMM, yyyy', 'es').format(date);

      if (_subscription!['status'] == 'trialing') {
        return 'Tu prueba termina el: $formattedDate';
      }
      if (_subscription!['status'] == 'canceled') {
        return 'Tus beneficios terminan el: $formattedDate';
      }
      return 'Vence el: $formattedDate';
    } catch (_) {
      return '';
    }
  }

  Widget _buildProfileOption(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primaryContainer.withOpacity(0.3),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  icon,
                  color: Theme.of(context).colorScheme.primary,
                  size: 24,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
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
              const Icon(Icons.chevron_right, color: Colors.grey),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProfileToggle(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primaryContainer.withOpacity(0.3),
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                color: Theme.of(context).colorScheme.primary,
                size: 24,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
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
            Switch(
              value: value,
              onChanged: onChanged,
              activeColor: Theme.of(context).colorScheme.primary,
            ),
          ],
        ),
      ),
    );
  }
}
