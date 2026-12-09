import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';
import '../../core/offline/sync_engine.dart';
import '../../core/services/device_services.dart';
import '../../core/theme/app_theme.dart';

class LabourAttendanceMobileScreen extends ConsumerStatefulWidget {
  const LabourAttendanceMobileScreen({super.key});

  @override
  ConsumerState<LabourAttendanceMobileScreen> createState() => _LabourAttendanceMobileScreenState();
}

class _LabourAttendanceMobileScreenState extends ConsumerState<LabourAttendanceMobileScreen> {
  final Map<int, String> _statuses = {1: 'present', 2: 'present', 3: 'present'};
  final List<(int, String, String)> _workers = const [
    (1, 'Ramesh Shinde', 'Pipe Fitter'),
    (2, 'Mahesh Pawar', 'Mason'),
    (3, 'Ganesh Jadhav', 'Helper'),
  ];

  Future<void> _save() async {
    final today = DateTime.now().toIso8601String().substring(0, 10);
    for (final w in _workers) {
      final status = _statuses[w.$1] ?? 'present';
      await ref.read(localDbProvider).enqueueMutation(
        clientMutationId: const Uuid().v4(),
        entityType: 'labour_attendance',
        payload: {
          'project_id': 1,
          'employee_id': w.$1,
          'attendance_date': today,
          'status': status,
          'working_hours': status == 'absent' ? 0 : status == 'half_day' ? 4 : 8,
          'overtime_hours': 0,
        },
      );
    }
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Labour attendance saved & queued')));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Site Labour Attendance')),
      body: Column(
        children: [
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: _workers.length,
              itemBuilder: (_, i) {
                final w = _workers[i];
                final current = _statuses[w.$1] ?? 'present';
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${w.$2} (${w.$3})', style: const TextStyle(fontWeight: FontWeight.w600)),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          children: ['present', 'half_day', 'absent'].map((s) {
                            return ChoiceChip(
                              label: Text(s.replaceAll('_', ' ')),
                              selected: current == s,
                              onSelected: (_) => setState(() => _statuses[w.$1] = s),
                            );
                          }).toList(),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: _save,
                style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
                child: const Text('Save Attendance'),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ExpenseEntryMobileScreen extends ConsumerStatefulWidget {
  const ExpenseEntryMobileScreen({super.key});

  @override
  ConsumerState<ExpenseEntryMobileScreen> createState() => _ExpenseEntryMobileScreenState();
}

class _ExpenseEntryMobileScreenState extends ConsumerState<ExpenseEntryMobileScreen> {
  final _amtCtrl = TextEditingController();
  final _payeeCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  String _cat = 'site_petty';
  String? _photoPath;

  Future<void> _submit() async {
    final amt = double.tryParse(_amtCtrl.text) ?? 0;
    if (amt <= 0 || _payeeCtrl.text.trim().isEmpty) return;
    await ref.read(localDbProvider).enqueueMutation(
      clientMutationId: const Uuid().v4(),
      entityType: 'expense',
      attachmentPath: _photoPath,
      payload: {
        'project_id': 1,
        'category': _cat,
        'expense_date': DateTime.now().toIso8601String().substring(0, 10),
        'amount': amt,
        'payment_mode': 'cash',
        'vendor_or_payee': _payeeCtrl.text.trim(),
        'description': _descCtrl.text.trim(),
      },
    );
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Site expense queued & synced')));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Site Expense Entry')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<String>(
            value: _cat,
            decoration: const InputDecoration(labelText: 'Expense Category'),
            items: const [
              DropdownMenuItem(value: 'site_petty', child: Text('Site Petty Cash')),
              DropdownMenuItem(value: 'machinery', child: Text('Machinery & Fuel')),
              DropdownMenuItem(value: 'labour', child: Text('Labour Expense')),
              DropdownMenuItem(value: 'purchase', child: Text('Local Material Purchase')),
            ],
            onChanged: (v) => setState(() => _cat = v ?? 'site_petty'),
          ),
          const SizedBox(height: 12),
          TextField(controller: _amtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount (₹) *')),
          const SizedBox(height: 12),
          TextField(controller: _payeeCtrl, decoration: const InputDecoration(labelText: 'Vendor / Payee *')),
          const SizedBox(height: 12),
          TextField(controller: _descCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Description')),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () async {
              final p = await DeviceServices.pickImage(fromCamera: true);
              if (mounted && p != null) setState(() => _photoPath = p);
            },
            icon: const Icon(Icons.receipt_long),
            label: Text(_photoPath == null ? 'Capture Bill Receipt' : 'Receipt Attached'),
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _submit,
            style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
            child: const Text('Submit Expense'),
          ),
        ],
      ),
    );
  }
}

class MaterialIssueMobileScreen extends ConsumerStatefulWidget {
  const MaterialIssueMobileScreen({super.key});

  @override
  ConsumerState<MaterialIssueMobileScreen> createState() => _MaterialIssueMobileScreenState();
}

class _MaterialIssueMobileScreenState extends ConsumerState<MaterialIssueMobileScreen> {
  final _qtyCtrl = TextEditingController();
  final _purposeCtrl = TextEditingController();
  int _matId = 2;

  Future<void> _submit() async {
    final qty = double.tryParse(_qtyCtrl.text) ?? 0;
    if (qty <= 0) return;
    await ref.read(localDbProvider).enqueueMutation(
      clientMutationId: const Uuid().v4(),
      entityType: 'material_issue',
      payload: {
        'project_id': 1,
        'location_id': 1,
        'material_id': _matId,
        'qty': qty,
        'issue_date': DateTime.now().toIso8601String().substring(0, 10),
        'purpose': _purposeCtrl.text.trim(),
      },
    );
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Material issue recorded')));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Site Material Issue')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<int>(
            value: _matId,
            decoration: const InputDecoration(labelText: 'Material'),
            items: const [
              DropdownMenuItem(value: 1, child: Text('DI K9 Pipe 350mm')),
              DropdownMenuItem(value: 2, child: Text('OPC 53 Grade Cement')),
              DropdownMenuItem(value: 3, child: Text('TMT Fe-550D 16mm Rebar')),
            ],
            onChanged: (v) => setState(() => _matId = v ?? 2),
          ),
          const SizedBox(height: 12),
          TextField(controller: _qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Issued Quantity *')),
          const SizedBox(height: 12),
          TextField(controller: _purposeCtrl, decoration: const InputDecoration(labelText: 'Work Location / Purpose')),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _submit,
            style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
            child: const Text('Issue Material'),
          ),
        ],
      ),
    );
  }
}

class ProfileAndPasswordScreen extends ConsumerStatefulWidget {
  const ProfileAndPasswordScreen({super.key});

  @override
  ConsumerState<ProfileAndPasswordScreen> createState() => _ProfileAndPasswordScreenState();
}

class _ProfileAndPasswordScreenState extends ConsumerState<ProfileAndPasswordScreen> {
  final _curCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  Map<String, dynamic> _user = {};

  @override
  void initState() {
    super.initState();
    _loadUser();
  }

  Future<void> _loadUser() async {
    final jsonStr = await ref.read(secureStorageProvider).getUserJson();
    if (jsonStr != null && mounted) setState(() => _user = jsonDecode(jsonStr));
  }

  Future<void> _changePassword() async {
    try {
      await ref.read(apiClientProvider).dio.post('/auth/change-password', data: {
        'current_password': _curCtrl.text,
        'new_password': _newCtrl.text,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Password updated successfully')));
        _curCtrl.clear();
        _newCtrl.clear();
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Failed to update password')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('User Profile & Security')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              leading: const CircleAvatar(child: Icon(Icons.person)),
              title: Text('${_user['full_name'] ?? 'Site User'}'),
              subtitle: Text('${_user['email'] ?? ''} • ${_user['role_name'] ?? ''}'),
            ),
          ),
          const SizedBox(height: 16),
          const Text('Change Password', style: TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          TextField(controller: _curCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Current Password')),
          const SizedBox(height: 10),
          TextField(controller: _newCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'New Password (min 6 chars)')),
          const SizedBox(height: 12),
          FilledButton(onPressed: _changePassword, child: const Text('Update Password')),
          const SizedBox(height: 24),
          OutlinedButton.icon(
            onPressed: () async {
              await ref.read(secureStorageProvider).clear();
              if (mounted) context.go('/login');
            },
            icon: const Icon(Icons.logout, color: Colors.red),
            label: const Text('Logout', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
  }
}
