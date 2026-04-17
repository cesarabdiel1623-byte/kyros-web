import 'package:flutter/material.dart';
import 'dart:math' as math;

class PaymentSuccessScreen extends StatefulWidget {
  final String planName;
  final VoidCallback? onContinue;

  const PaymentSuccessScreen({
    super.key,
    required this.planName,
    this.onContinue,
  });

  @override
  State<PaymentSuccessScreen> createState() => _PaymentSuccessScreenState();
}

class _PaymentSuccessScreenState extends State<PaymentSuccessScreen>
    with TickerProviderStateMixin {
  late AnimationController _checkController;
  late AnimationController _cardController;
  late AnimationController _particleController;
  late AnimationController _pulseController;

  late Animation<double> _checkProgress;
  late Animation<double> _cardScale;
  late Animation<double> _cardOpacity;
  late Animation<double> _pulse;

  @override
  void initState() {
    super.initState();

    _cardController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );
    _checkController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    );
    _particleController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat(reverse: true);

    _cardScale = CurvedAnimation(parent: _cardController, curve: Curves.elasticOut)
        .drive(Tween(begin: 0.7, end: 1.0));
    _cardOpacity = CurvedAnimation(parent: _cardController, curve: Curves.easeOut)
        .drive(Tween(begin: 0.0, end: 1.0));
    _checkProgress = CurvedAnimation(parent: _checkController, curve: Curves.easeOut)
        .drive(Tween(begin: 0.0, end: 1.0));
    _pulse = CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut)
        .drive(Tween(begin: 1.0, end: 1.15));

    // Sequence animations
    _cardController.forward().then((_) {
      _checkController.forward();
      _particleController.forward();
    });
  }

  @override
  void dispose() {
    _checkController.dispose();
    _cardController.dispose();
    _particleController.dispose();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0A0F1E),
      body: Stack(
        children: [
          // Background gradient blobs
          Positioned(
            top: -100,
            left: -80,
            child: _buildBlob(const Color(0xFF10B981), 300),
          ),
          Positioned(
            bottom: -80,
            right: -60,
            child: _buildBlob(const Color(0xFF3B82F6), 250),
          ),

          // Particles
          AnimatedBuilder(
            animation: _particleController,
            builder: (context, _) => CustomPaint(
              painter: _ParticlePainter(_particleController.value),
              size: MediaQuery.of(context).size,
            ),
          ),

          // Main content
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: AnimatedBuilder(
                  animation: Listenable.merge([_cardController]),
                  builder: (context, child) => Opacity(
                    opacity: _cardOpacity.value,
                    child: Transform.scale(
                      scale: _cardScale.value,
                      child: child,
                    ),
                  ),
                  child: Container(
                    constraints: const BoxConstraints(maxWidth: 400),
                    decoration: BoxDecoration(
                      color: const Color(0xFF111829).withOpacity(0.95),
                      borderRadius: BorderRadius.circular(28),
                      border: Border.all(
                        color: Colors.white.withOpacity(0.07),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF10B981).withOpacity(0.08),
                          blurRadius: 60,
                          spreadRadius: 10,
                        ),
                        BoxShadow(
                          color: Colors.black.withOpacity(0.5),
                          blurRadius: 40,
                        ),
                      ],
                    ),
                    padding: const EdgeInsets.fromLTRB(32, 44, 32, 44),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Logo
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            AnimatedBuilder(
                              animation: _pulse,
                              builder: (_, __) => Container(
                                width: 10,
                                height: 10,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: const LinearGradient(
                                    colors: [Color(0xFF3B82F6), Color(0xFF10B981)],
                                  ),
                                  boxShadow: [
                                    BoxShadow(
                                      color: const Color(0xFF3B82F6).withOpacity(0.6),
                                      blurRadius: 8 * _pulse.value,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            const Text(
                              'KYROS',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 20,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 3,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 36),

                        // Animated checkmark circle
                        AnimatedBuilder(
                          animation: _pulseController,
                          builder: (_, child) => Stack(
                            alignment: Alignment.center,
                            children: [
                              // Outer ring pulse
                              Container(
                                width: 110 * _pulse.value,
                                height: 110 * _pulse.value,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: const Color(0xFF10B981)
                                        .withOpacity(0.2 / _pulse.value),
                                    width: 2,
                                  ),
                                ),
                              ),
                              child!,
                            ],
                          ),
                          child: Container(
                            width: 96,
                            height: 96,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              gradient: const LinearGradient(
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                                colors: [Color(0xFF059669), Color(0xFF047857)],
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF10B981).withOpacity(0.4),
                                  blurRadius: 30,
                                  spreadRadius: 2,
                                ),
                              ],
                            ),
                            child: AnimatedBuilder(
                              animation: _checkProgress,
                              builder: (_, __) => CustomPaint(
                                painter: _CheckPainter(_checkProgress.value),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 28),

                        // Badge tag
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFF10B981).withOpacity(0.1),
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(
                              color: const Color(0xFF10B981).withOpacity(0.25),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 6,
                                height: 6,
                                decoration: const BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: Color(0xFF34D399),
                                ),
                              ),
                              const SizedBox(width: 6),
                              const Text(
                                'PAGO CONFIRMADO',
                                style: TextStyle(
                                  color: Color(0xFF34D399),
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.2,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),

                        // Heading
                        const Text(
                          '¡Suscripción\nActivada!',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Color(0xFFF0F4FF),
                            fontSize: 32,
                            fontWeight: FontWeight.w800,
                            height: 1.15,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          'Tu plan ${widget.planName} ya está activo.\nAhora tienes acceso completo a Kyros.',
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: Color(0xFF8899C0),
                            fontSize: 15,
                            height: 1.6,
                          ),
                        ),
                        const SizedBox(height: 28),

                        // Divider
                        Container(
                          height: 1,
                          color: Colors.white.withOpacity(0.07),
                          margin: const EdgeInsets.symmetric(horizontal: -8),
                        ),
                        const SizedBox(height: 24),

                        // Feature list
                        ..._buildFeatures(),
                        const SizedBox(height: 28),

                        // CTA Button
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton(
                            onPressed: widget.onContinue ?? () {
                              if (Navigator.canPop(context)) {
                                Navigator.pop(context, true);
                              } else {
                                Navigator.pushReplacementNamed(context, '/home');
                              }
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF2563EB),
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 17),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                              elevation: 0,
                              shadowColor: Colors.transparent,
                            ).copyWith(
                              backgroundColor: WidgetStateProperty.all(
                                const Color(0xFF2563EB),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: const [
                                Text(
                                  'Empezar ahora',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.2,
                                  ),
                                ),
                                SizedBox(width: 8),
                                Icon(Icons.arrow_forward_rounded, size: 18),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildFeatures() {
    final features = [
      'Gestión de citas y calendario',
      'Administración de empleados',
      'Asistente IA incluido',
      'Estadísticas y reportes',
    ];
    return features.map((f) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              color: const Color(0xFF10B981).withOpacity(0.12),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.check_rounded,
              size: 13,
              color: Color(0xFF10B981),
            ),
          ),
          const SizedBox(width: 12),
          Text(
            f,
            style: const TextStyle(
              color: Color(0xFF8899C0),
              fontSize: 14,
            ),
          ),
        ],
      ),
    )).toList();
  }

  Widget _buildBlob(Color color, double size) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: color.withOpacity(0.06),
      ),
    );
  }
}

// ─── Custom Painters ──────────────────────────────────────────────────────────

class _CheckPainter extends CustomPainter {
  final double progress;
  _CheckPainter(this.progress);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;

    final path = Path();
    // Checkmark points (relative to center)
    final cx = size.width / 2;
    final cy = size.height / 2;
    path.moveTo(cx - 14, cy);
    path.lineTo(cx - 4, cy + 10);
    path.lineTo(cx + 14, cy - 10);

    final pathMetrics = path.computeMetrics().first;
    final extractedPath = pathMetrics.extractPath(
      0,
      pathMetrics.length * progress,
    );
    canvas.drawPath(extractedPath, paint);
  }

  @override
  bool shouldRepaint(_CheckPainter old) => old.progress != progress;
}

class _ParticlePainter extends CustomPainter {
  final double progress;
  _ParticlePainter(this.progress);

  @override
  void paint(Canvas canvas, Size size) {
    if (progress == 0) return;
    final rng = math.Random(42);
    final paint = Paint()..style = PaintingStyle.fill;

    final colors = [
      const Color(0xFF10B981),
      const Color(0xFF3B82F6),
      const Color(0xFF8B5CF6),
      const Color(0xFFF59E0B),
      const Color(0xFF34D399),
    ];

    for (int i = 0; i < 30; i++) {
      final angle = rng.nextDouble() * 2 * math.pi;
      final radius = (rng.nextDouble() * 0.35 + 0.05) * (size.width < size.height ? size.width : size.height);
      final offset = Offset(
        size.width / 2 + math.cos(angle) * radius * progress,
        size.height / 2 + math.sin(angle) * radius * progress - (progress * progress * 80),
      );
      final particleSize = (rng.nextDouble() * 4 + 2) * (1 - progress * 0.7);
      paint.color = colors[i % colors.length].withOpacity(1 - progress * 0.8);
      canvas.drawCircle(offset, particleSize, paint);
    }
  }

  @override
  bool shouldRepaint(_ParticlePainter old) => old.progress != progress;
}
