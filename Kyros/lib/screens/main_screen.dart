import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/screens/calendar/calendar_screen.dart';
import 'package:kyros/screens/statistics/statistics_screen.dart';
import 'package:kyros/screens/management/management_screen.dart';
import 'package:kyros/screens/profile/profile_screen.dart';
import 'package:kyros/screens/ai_chat/ai_chat_modal.dart';
import 'package:shared_preferences/shared_preferences.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  int _selectedIndex = 0; // Start at Calendar
  bool _isBranchUser = false;
  String _branchId = '';
  bool _isAdvancedPlan = false;

  @override
  void initState() {
    super.initState();
    _loadRoleFromPrefsFirst(); // Fast path: reads cached SharedPreferences
    _checkSubscriptionPlan();
  }

  /// FAST PATH: Read role from SharedPreferences immediately (set during login/splash).
  /// Then verify with DB in the background. This prevents the race condition
  /// where screens are built with isBranchUser=false before the DB async call.
  Future<void> _loadRoleFromPrefsFirst() async {
    // Step 1: Read from cache (fast)
    final prefs = await SharedPreferences.getInstance();
    final cachedRole = prefs.getString('userRole') ?? '';
    final cachedBranchId = prefs.getString('branchId') ?? '';

    if (cachedRole == 'sucursal' && mounted) {
      setState(() {
        _isBranchUser = true;
        _branchId = cachedBranchId;
      });
    }

    // Step 2: Always verify with DB (updates prefs if needed)
    await _loadUserRole();
  }

  Future<void> _loadUserRole() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;

    try {
      final data = await Supabase.instance.client
          .from('user_profiles')
          .select('rol, branch_id')
          .eq('id', user.id)
          .maybeSingle();

      if (data != null && data['rol'] == 'sucursal') {
        if (mounted) {
          setState(() {
            _isBranchUser = true;
            _branchId = data['branch_id']?.toString() ?? '';
          });
        }
      }
    } catch (e) {
      debugPrint('Error fetch user profile: $e');
    }
  }

  Future<void> _checkSubscriptionPlan() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;

    try {
      final res = await Supabase.instance.client
          .from('subscriptions')
          .select('plans(code)')
          .eq('user_id', user.id)
          .maybeSingle();

      if (res != null && res['plans'] != null) {
        final code = res['plans']['code'];
        if (mounted) {
          setState(() {
            _isAdvancedPlan = (code == 'regular' || code == 'pro');
          });
        }
      }
    } catch (e) {
      debugPrint('Error check plan: $e');
    }
  }

  List<Widget> get _screens => [
    CalendarScreen(
      onNavBarVisibilityChanged: (visible) {
        _canShowNavBar = visible;
        if (visible) {
          _ignoreScrollEvents = true;
          setState(() => _isBottomNavVisible = true);
          Future.delayed(const Duration(milliseconds: 800), () {
            if (mounted) setState(() => _ignoreScrollEvents = false);
          });
        } else {
          setState(() => _isBottomNavVisible = false);
        }
      },
    ),
    ManagementScreen(isBranchUser: _isBranchUser, branchId: _branchId),
    StatisticsScreen(isBranchUser: _isBranchUser, branchId: _branchId),
    ProfileScreen(isBranchUser: _isBranchUser),
  ];

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  bool _isBottomNavVisible = true;
  bool _canShowNavBar = true;
  bool _ignoreScrollEvents = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _selectedIndex,
        children: _screens,
      ),
      floatingActionButton: _isAdvancedPlan
          ? FloatingActionButton(
              onPressed: () {
                showModalBottomSheet(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: Colors.transparent,
                  builder: (context) => const AiChatModal(),
                );
              },
              backgroundColor: const Color(0xFF3B82F6),
              foregroundColor: Colors.white,
              shape: const CircleBorder(),
              child: const Icon(Icons.auto_awesome),
            )
          : null,
      bottomNavigationBar: _isBottomNavVisible
          ? BottomNavigationBar(
              type: BottomNavigationBarType.fixed,
              // Edge-to-edge: add system navigation bar height as padding
              // This makes the nav bar blend seamlessly like WhatsApp
              items: const <BottomNavigationBarItem>[
                BottomNavigationBarItem(
                  icon: Icon(Icons.calendar_today_outlined),
                  activeIcon: Icon(Icons.calendar_today),
                  label: 'Calendario',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.store_outlined),
                  activeIcon: Icon(Icons.store),
                  label: 'Gestión',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.bar_chart_outlined),
                  activeIcon: Icon(Icons.bar_chart),
                  label: 'Estadísticas',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.person_outline),
                  activeIcon: Icon(Icons.person),
                  label: 'Perfil',
                ),
              ],
              currentIndex: _selectedIndex,
              selectedItemColor: Theme.of(context).colorScheme.primary,
              onTap: _onItemTapped,
            )
          : const SizedBox.shrink(),
    );
  }
}

