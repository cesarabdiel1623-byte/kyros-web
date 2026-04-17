class Service {
  final String id;
  final String name;
  final double price;
  final int durationMinutes;

  Service({
    required this.id,
    required this.name,
    required this.price,
    required this.durationMinutes,
  });

  factory Service.fromMap(Map<String, dynamic> map) {
    return Service(
      id: map['id'] as String,
      name: map['name'] as String,
      price: (map['price'] as num).toDouble(),
      durationMinutes: map['duration_minutes'] as int,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'name': name,
      'price': price,
      'duration_minutes': durationMinutes,
    };
  }
}
