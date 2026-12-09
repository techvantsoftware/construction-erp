import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:uuid/uuid.dart';
import '../../core/offline/sync_engine.dart';
import '../../core/theme/app_theme.dart';

class MachineryLogScreen extends ConsumerStatefulWidget {
  final bool isFuel;
  const MachineryLogScreen({super.key, required this.isFuel});

  @override
  ConsumerState<MachineryLogScreen> createState() => _MachineryLogScreenState();
}

class _MachineryLogScreenState extends ConsumerState<MachineryLogScreen> {
  final _val1Ctrl = TextEditingController();
  final _val2Ctrl = TextEditingController();

  Future<void> _submit() async {
    final v1 = double.tryParse(_val1Ctrl.text) ?? 0;
    final v2 = double.tryParse(_val2Ctrl.text) ?? 0;
    await ref.read(localDbProvider).enqueueMutation(
      clientMutationId: const Uuid().v4(),
      entityType: widget.isFuel ? 'machinery_fuel' : 'machinery_reading',
      payload: widget.isFuel
          ? {'asset_id': 2, 'log_date': DateTime.now().toIso8601String().substring(0, 10), 'fuel_liters': v1, 'meter_reading': v2}
          : {'asset_id': 1, 'reading_date': DateTime.now().toIso8601String().substring(0, 10), 'opening_reading': v1, 'closing_reading': v2},
    );
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Machinery log saved & synced')));
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.isFuel ? 'Machinery Fuel Log' : 'Daily Meter Reading')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(controller: _val1Ctrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: widget.isFuel ? 'Fuel Liters *' : 'Opening Reading *')),
            const SizedBox(height: 12),
            TextField(controller: _val2Ctrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: widget.isFuel ? 'Meter Reading *' : 'Closing Reading *')),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _submit,
              style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
              child: const Text('Save Entry'),
            ),
          ],
        ),
      ),
    );
  }
}

class QrScannerScreen extends ConsumerStatefulWidget {
  const QrScannerScreen({super.key});

  @override
  ConsumerState<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends ConsumerState<QrScannerScreen> {
  String? _scanned;
  Map<String, dynamic>? _itemData;

  Future<void> _lookup(String code) async {
    setState(() => _scanned = code);
    try {
      final resp = await ref.read(apiClientProvider).dio.get('/inventory/items/$code');
      setState(() => _itemData = resp.data['data']['item']);
    } catch (_) {
      setState(() => _itemData = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Scan Inventory / Machinery QR')),
      body: Column(
        children: [
          Expanded(
            flex: 2,
            child: MobileScanner(
              onDetect: (capture) {
                final code = capture.barcodes.firstOrNull?.rawValue;
                if (code != null && code != _scanned) _lookup(code);
              },
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Scanned Code: ${_scanned ?? 'Point camera at QR tag'}', style: const TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  if (_itemData != null) Text('${_itemData!['item_code']} — ${_itemData!['name']}'),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class MobileAiScreen extends ConsumerStatefulWidget {
  const MobileAiScreen({super.key});

  @override
  ConsumerState<MobileAiScreen> createState() => _MobileAiScreenState();
}

class _MobileAiScreenState extends ConsumerState<MobileAiScreen> {
  final _ctrl = TextEditingController();
  String _reply = 'Ask about pending PO approvals, BG expiry, or fuel anomalies.';

  Future<void> _ask() async {
    if (_ctrl.text.trim().isEmpty) return;
    final resp = await ref.read(apiClientProvider).dio.post('/ai/chat', data: {'prompt': _ctrl.text.trim()});
    setState(() => _reply = resp.data['data']['reply']);
    _ctrl.clear();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('AI Site Assistant')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Expanded(child: Card(child: Padding(padding: const EdgeInsets.all(16), child: Text(_reply)))),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: TextField(controller: _ctrl, decoration: const InputDecoration(hintText: 'Ask ERP assistant…'))),
                const SizedBox(width: 8),
                IconButton.filled(onPressed: _ask, icon: const Icon(Icons.send)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class GrnTransferPlaceholderScreen extends ConsumerWidget {
  final String title;
  final String endpoint;
  const GrnTransferPlaceholderScreen({super.key, required this.title, required this.endpoint});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: FutureBuilder(
        future: ref.read(apiClientProvider).dio.get(endpoint),
        builder: (context, snap) {
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final list = (snap.data!.data['data'] as List<dynamic>?) ?? [];
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: list.length,
            itemBuilder: (_, i) {
              final item = list[i];
              return Card(
                child: ListTile(
                  title: Text('${item['grn_no'] ?? item['transfer_no'] ?? item['id']}'),
                  subtitle: Text('${item['vendor_name'] ?? item['from_location'] ?? ''} → ${item['location_name'] ?? item['to_location'] ?? ''}'),
                  trailing: Chip(label: Text('${item['status']}')),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
