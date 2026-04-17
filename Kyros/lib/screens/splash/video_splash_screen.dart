import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:kyros/screens/main_screen.dart';
import 'package:kyros/screens/profile/onboarding_plan_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

class VideoSplashScreen extends StatefulWidget {
  const VideoSplashScreen({super.key});

  @override
  State<VideoSplashScreen> createState() => _VideoSplashScreenState();
}

class _VideoSplashScreenState extends State<VideoSplashScreen> {
  late VideoPlayerController _controller;
  bool _isInitialized = false;
  bool _hasPlan = true;
  bool _checkDone = false;
  bool _navigated = false; // guard: prevents double navigation

  @override
  void initState() {
    super.initState();
    _initializeVideo();
    _checkSubscription();
  }

  Future<void> _checkSubscription() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) {
      _checkDone = true;
      return;
    }

    // 1. Check SharedPreferences first (fast path, set during login)
    final prefs = await SharedPreferences.getInstance();
    final cachedRole = prefs.getString('userRole');
    if (cachedRole == 'sucursal') {
      _hasPlan = true;
      _checkDone = true;
      return;
    }

    // 2. Always verify against DB (same as web subscriptionGuard fallback)
    // This handles the race condition where SharedPreferences isn't written yet
    try {
      final profile = await Supabase.instance.client
          .from('user_profiles')
          .select('rol, branch_id, owner_id')
          .eq('id', user.id)
          .maybeSingle();

      if (profile != null && profile['rol'] == 'sucursal') {
        // Save to prefs for next time (fix race condition)
        await prefs.setString('userRole', 'sucursal');
        await prefs.setString('branchId', (profile['branch_id'] ?? '').toString());
        await prefs.setString('ownerId', (profile['owner_id'] ?? '').toString());
        _hasPlan = true;
        _checkDone = true;
        return;
      }
      // It's an owner — save role
      await prefs.setString('userRole', 'dueno');
    } catch (e) {
      debugPrint('Error checking user profile role: $e');
    }

    // 3. Owner: check subscription using SERVER time (immune to device clock manipulation)
    try {
      final res = await Supabase.instance.client
          .rpc('check_subscription_valid', params: {'p_user_id': user.id})
          .maybeSingle();

      if (res == null) {
        _hasPlan = false;
      } else {
        _hasPlan = res['is_valid'] == true;
      }
      debugPrint('Subscription check: is_valid=${res?['is_valid']}, status=${res?['status']}, server_now=${res?['server_now']}');
    } catch (e) {
      debugPrint('Error check sub: $e');
      _hasPlan = false;
    }
    _checkDone = true;
  }

  Future<void> _initializeVideo() async {
    _controller = VideoPlayerController.asset('assets/videos/intro.mp4');

    try {
      await _controller.initialize();
      if (mounted) {
        setState(() => _isInitialized = true);
      }

      _controller.play();

      _controller.addListener(() {
        if (_controller.value.position >= _controller.value.duration) {
          _finishSplash();
        }
      });
    } catch (e) {
      debugPrint('Error al cargar video: $e');
      _finishSplash();
    }
  }

  void _finishSplash() async {
    // Guard: Only navigate once
    if (!mounted || _navigated) return;
    _navigated = true;

    // Wait for subscription check to finish
    while (!_checkDone) {
      await Future.delayed(const Duration(milliseconds: 100));
    }

    if (!mounted) return;

    if (!_hasPlan) {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const OnboardingPlanScreen()),
      );
    } else {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const MainScreen()),
      );
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: _isInitialized
            ? SizedBox(
                width: 250,
                height: 250,
                child: Center(
                  child: AspectRatio(
                    aspectRatio: _controller.value.aspectRatio,
                    child: VideoPlayer(_controller),
                  ),
                ),
              )
            : const CircularProgressIndicator(),
      ),
    );
  }
}
