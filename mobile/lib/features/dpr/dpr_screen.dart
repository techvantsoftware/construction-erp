import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';
import '../../core/offline/sync_engine.dart';
import '../../core/services/device_services.dart';
import '../../core/theme/app_theme.dart';

class DprScreen extends ConsumerStatefulWidget {
  const DprScreen({super.key});

  @override
  ConsumerState<DprScreen> createState() => _DprScreenState();
}

class _DprScreenState extends ConsumerState<DprScreen> {
  final _workCtrl = TextEditingController();
  final _boqCtrl = TextEditingController(text: '12000');
  final _prevCtrl = TextEditingController(text: '7440');
  final _todayCtrl = TextEditingController(text: '0');
  final _labourCtrl = TextEditingController(text: '35');
  final _planCtrl = TextEditingController();

  String _weather = 'clear';
  String? _photoPath;
  double? _lat;
  double? _lng;
  bool _saving = false;

  double get _totalQty => (double.tryParse(_prevCtrl.text) ?? 0) + (double.tryParse(_todayCtrl.text) ?? 0);
  double get _balanceQty => ((double.tryParse(_boqCtrl.text) ?? 0) - _totalQty).clamp(0, double.infinity);

  Future<void> _capturePhoto(bool camera) async {
    final path = await DeviceServices.pickImage(fromCamera: camera);
    final pos = await DeviceServices.getCurrentLocation();
    if (mounted) {
      setState(() {
        if (path != null) _photoPath = path;
        _lat = pos?.latitude;
        _lng = pos?.longitude;
      });
    }
  }

  Future<void> _submit() async {
    if (_workCtrl.text.trim().isEmpty) return;
    setState(() => _saving = true);
    final mutationId = const Uuid().v4();
    await ref.read(localDbProvider).enqueueMutation(
      clientMutationId: mutationId,
      entityType: 'dpr',
      attachmentPath: _photoPath,
      payload: {
        'project_id': 1,
        'report_date': DateTime.now().toIso8601String().substring(0, 10),
        'weather': _weather,
        'work_summary': _workCtrl.text.trim(),
        'boq_qty': double.tryParse(_boqCtrl.text) ?? 0,
        'prev_qty': double.tryParse(_prevCtrl.text) ?? 0,
        'today_qty': double.tryParse(_todayCtrl.text) ?? 0,
        'labour_count': int.tryParse(_labourCtrl.text) ?? 0,
        'tomorrow_plan': _planCtrl.text.trim(),
        'latitude': _lat,
        'longitude': _lng,
      },
    );
    await ref.read(syncEngineProvider.notifier).syncNow();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('DPR saved & queued for sync')));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Daily Progress Report (DPR)')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(controller: _workCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Work Done Today *')),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: TextField(controller: _boqCtrl, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'BOQ Qty'))),
            const SizedBox(width: 8),
            Expanded(child: TextField(controller: _prevCtrl, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Prev Qty'))),
            const SizedBox(width: 8),
            Expanded(child: TextField(controller: _todayCtrl, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'Today Qty'))),
          ]),
          const SizedBox(height: 8),
          Text('Total: ${_totalQty.toStringAsFixed(1)}   •   Balance: ${_balanceQty.toStringAsFixed(1)}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 12),
          TextField(controller: _labourCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Labour Headcount')),
          const SizedBox(height: 12),
          const Text('Weather Condition', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            children: ['clear', 'cloudy', 'rain', 'heavy_rain'].map((w) {
              return ChoiceChip(
                label: Text(w.replaceAll('_', ' ')),
                selected: _weather == w,
                onSelected: (_) => setState(() => _weather = w),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          TextField(controller: _planCtrl, decoration: const InputDecoration(labelText: "Tomorrow's Plan")),
          const SizedBox(height: 14),
          Row(
            children: [
              OutlinedButton.icon(onPressed: () => _capturePhoto(true), icon: const Icon(Icons.camera_alt), label: const Text('Take Photo + GPS')),
              const SizedBox(width: 8),
              OutlinedButton.icon(onPressed: () => _capturePhoto(false), icon: const Icon(Icons.photo_library), label: const Text('Gallery')),
            ],
          ),
          if (_photoPath != null || _lat != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text('Attached: ${_photoPath ?? 'none'} | GPS: ${_lat?.toStringAsFixed(4)}, ${_lng?.toStringAsFixed(4)}', style: const TextStyle(fontSize: 11, color: Colors.black54)),
            ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _saving ? null : _submit,
            style: FilledButton.styleFrom(backgroundColor: AppTheme.primaryBlue, padding: const EdgeInsets.symmetric(vertical: 14)),
            child: Text(_saving ? 'Submitting...' : 'Submit DPR'),
          ),
        ],
      ),
    );
  }
}
