class Employee {
  final String id;
  final String firstName;
  final String lastName;
  final String? role;
  final String? phone;
  final String? color; // Hex string format: 0xFFRRGGBB
  final String? branchId;

  Employee({
    required this.id,
    required this.firstName,
    required this.lastName,
    this.role,
    this.phone,
    this.color,
    this.branchId,
  });

  factory Employee.fromMap(Map<String, dynamic> map) {
    return Employee(
      id: map['id'] as String,
      firstName: map['first_name'] as String,
      lastName: map['last_name'] as String,
      role: map['role'] as String?,
      phone: map['phone'] as String?,
      color: map['color'] as String?,
      branchId: map['branch_id'] as String?,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'first_name': firstName,
      'last_name': lastName,
      'role': role,
      'phone': phone,
      'color': color,
      'branch_id': branchId,
    };
  }

  String get fullName => '$firstName $lastName';
}
