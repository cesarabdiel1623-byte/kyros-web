class JobRole {
  final String id;
  final String name;

  JobRole({
    required this.id,
    required this.name,
  });

  factory JobRole.fromMap(Map<String, dynamic> map) {
    return JobRole(
      id: map['id'] as String,
      name: map['name'] as String,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'name': name,
    };
  }
}
