import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';
import '../../core/offline/sync_engine.dart';
import '../../core/services/device_services.dart';
import '../../core/theme/app_theme.dart';

class PurchaseRequestScreen extends ConsumerStatefulWidget {
  const PurchaseRequestScreen({super.key});

  @override
  ConsumerState<PurchaseRequestScreen> createState() => _PurchaseRequestScreenState();
}

class _PurchaseRequestScreenState extends ConsumerState<PurchaseRequestScreen> {
  final _qtyCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();
  int _materialId = 2; // OPC 53 Cement
  String _priority = 'normal';
  String? _photoPath;

  Future<void> _submit() async {
    final qty = double.tryParse(_qtyCtrl.text) ?? 0;
    if (qty <= 0) return;
    final pos = await DeviceServices.getCurrentLocation();

    await ref.read(localDbProvider).enqueueMutation(
      clientMutationId: const Uuid().v4(),
      entityType: 'purchase_requisition',
      attachmentPath: _photoPath,
      payload: {
        'project_id': 1,
        'material_id': _materialId,
        'requested_qty': qty,
        'required_date': DateTime.now().add(const Duration(days: 5)).toIso8601String().substring(0, 10),
        'priority': _priority,
        'remarks': _remarksCtrl.text.trim(),
        'latitude': pos?.latitude,
        'longitude': pos?.longitude,
      },
    );
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Purchase Request queued & synced')));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Material Purchase Request')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<int>(
            value: _materialId,
            decoration: const InputDecoration(labelText: 'Material'),
            items: const [
              DropdownMenuItem(value: 1, child: Text('DI K9 Pipe 350mm')),
              DropdownMenuItem(value: 2, child: Text('OPC 53 Grade Cement')),
              DropdownMenuItem(value: 3, child: Text('TMT Fe-550D 16mm Rebar')),
            ],
            onChanged: (v) => setState(() => _materialId = v ?? 2),
          ),
          const SizedBox(height: 12),
          TextField(controller: _qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Required Quantity *')),
          const SizedBox(height: 12),
          const Text('Priority', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            children: ['normal', 'urgent', 'critical'].map((p) {
              return ChoiceChip(label: Text(p), selected: _priority == p, onSelected: (_) => setState(() => _priority = p));
            }).toList(),
          ),
          const SizedBox(height: 12),
          TextField(controller: _remarksCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Site Remarks')),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () async {
              final p = await DeviceServices.pickImage(fromCamera: true);
              if (mounted && p != null) setState(() => _photoPath = p);
            },
            icon: const Icon(Icons.camera_alt),
            label: Text(_photoPath == null ? 'Attach Site Photo' : 'Photo Attached'),
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _submit,
            style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
            child: const Text('Submit Request'),
          ),
        ],
      ),
    );
  }
}
