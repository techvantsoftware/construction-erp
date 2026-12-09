import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/offline/sync_engine.dart';
import '../../core/theme/app_theme.dart';

class SiteHomeScreen extends ConsumerStatefulWidget {
  const SiteHomeScreen({super.key});

  @override
  ConsumerState<SiteHomeScreen> createState() => _SiteHomeScreenState();
}

class _SiteHomeScreenState extends ConsumerState<SiteHomeScreen> {
  int _tabIndex = 0;
  Map<String, dynamic> _cache = {};

  @override
  void initState() {
    super.initState();
    _loadCache();
  }

  Future<void> _loadCache() async {
    final c = await ref.read(localDbProvider).getCache('bootstrap');
    if (c is Map<String, dynamic> && mounted) {
      setState(() => _cache = c);
    }
  }

  @override
  Widget build(BuildContext context) {
    final sync = ref.watch(syncEngineProvider);
    final projects = (_cache['projects'] as List<dynamic>?) ?? [];
    final approvals = (_cache['pendingApprovals'] as List<dynamic>?) ?? [];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Site Home — Construction ERP', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
        actions: [
          IconButton(
            icon: const Icon(Icons.account_circle_outlined),
            onPressed: () => context.push('/profile'),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ActionChip(
              avatar: Icon(sync.isOnline ? Icons.cloud_done : Icons.cloud_off, size: 16, color: sync.isOnline ? Colors.greenAccent : Colors.amber),
              label: Text(
                sync.syncing ? 'Syncing…' : '${sync.isOnline ? 'Online' : 'Offline'} (${sync.pendingCount})',
                style: const TextStyle(color: Colors.white, fontSize: 11),
              ),
              backgroundColor: Colors.white12,
              onPressed: () async {
                await ref.read(syncEngineProvider.notifier).syncNow();
                await _loadCache();
              },
            ),
          ),
        ],
      ),
      body: IndexedStack(
        index: _tabIndex,
        children: [
          _buildHomeTab(context, projects.length, approvals.length, sync),
          _buildProjectsTab(projects),
          _buildTasksTab(approvals),
          _buildAlertsTab(),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.apartment_outlined), selectedIcon: Icon(Icons.apartment), label: 'Projects'),
          NavigationDestination(icon: Icon(Icons.task_alt_outlined), selectedIcon: Icon(Icons.task_alt), label: 'Tasks'),
          NavigationDestination(icon: Icon(Icons.notifications_outlined), selectedIcon: Icon(Icons.notifications), label: 'Alerts'),
        ],
      ),
    );
  }

  Widget _buildHomeTab(BuildContext context, int projCount, int approvalCount, SyncState sync) {
    final actions = [
      ('Purchase Request', Icons.shopping_cart_outlined, '/purchase-request'),
      ('GRN Entry', Icons.inventory_2_outlined, '/grn'),
      ('Material Issue', Icons.outbox_outlined, '/material-issue'),
      ('Daily DPR', Icons.assignment_outlined, '/dpr'),
      ('Labour Attendance', Icons.groups_outlined, '/labour-attendance'),
      ('Expense Entry', Icons.receipt_long_outlined, '/expense-entry'),
      ('Meter Reading', Icons.speed_outlined, '/machinery-reading'),
      ('Fuel Log', Icons.local_gas_station_outlined, '/machinery-fuel'),
      ('Stock Transfer', Icons.swap_horiz_outlined, '/transfer'),
      ('QR Scan', Icons.qr_code_scanner, '/qr-scan'),
      ('AI Assistant', Icons.auto_awesome, '/ai'),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: AppTheme.navy900,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text('Techvant Infra Pvt. Ltd.', style: TextStyle(color: Colors.white70, fontSize: 12)),
                SizedBox(height: 4),
                Text('Vita Water Supply Project • Vita Site', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                SizedBox(height: 6),
                Text('Offline-first site capture enabled with GPS & photo proof', style: TextStyle(color: Colors.white60, fontSize: 12)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            _statTile('Projects', '$projCount', AppTheme.primaryBlue),
            const SizedBox(width: 10),
            _statTile('Pending Approvals', '$approvalCount', AppTheme.amber),
            const SizedBox(width: 10),
            _statTile('Offline Queue', '${sync.pendingCount}', AppTheme.emerald),
          ],
        ),
        const SizedBox(height: 18),
        const Text('Quick Actions', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
        const SizedBox(height: 10),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisSpacing: 10,
          mainAxisSpacing: 10,
          childAspectRatio: 2.1,
          children: actions.map((a) {
            return InkWell(
              onTap: () => context.push(a.$3),
              borderRadius: BorderRadius.circular(14),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Row(
                    children: [
                      Icon(a.$2, color: AppTheme.primaryBlue),
                      const SizedBox(width: 10),
                      Expanded(child: Text(a.$1, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),
        Card(
          color: const Color(0xFFEEF2FF),
          child: ListTile(
            leading: const Icon(Icons.mic_none, color: AppTheme.primaryBlue),
            title: const Text('AI Voice/Text Command', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
            subtitle: const Text('"Vita site sathi 500 cement bags chi purchase request kara"', style: TextStyle(fontSize: 12)),
            onTap: () => context.push('/ai'),
          ),
        ),
      ],
    );
  }

  Widget _statTile(String label, String val, Color color) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontSize: 11, color: Colors.black54)),
              const SizedBox(height: 4),
              Text(val, style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: color)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProjectsTab(List<dynamic> projects) {
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: projects.length,
      itemBuilder: (_, i) {
        final p = projects[i];
        return Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            title: Text('${p['code']} — ${p['name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('${p['location'] ?? ''} • Progress: ${p['progress_pct']}%'),
            trailing: Chip(label: Text('${p['status']}')),
          ),
        );
      },
    );
  }

  Widget _buildTasksTab(List<dynamic> approvals) {
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: approvals.length,
      itemBuilder: (_, i) {
        final po = approvals[i];
        return Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            title: Text('Approval Required: ${po['po_no']}'),
            subtitle: Text('Amount: ₹${po['total_amount']}'),
            trailing: FilledButton(
              onPressed: () async {
                await ref.read(apiClientProvider).dio.post('/purchase/orders/${po['id']}/decision', data: {'decision': 'approved'});
                await ref.read(syncEngineProvider.notifier).syncNow();
                await _loadCache();
              },
              child: const Text('Approve'),
            ),
          ),
        );
      },
    );
  }

  Widget _buildAlertsTab() {
    return FutureBuilder(
      future: ref.read(apiClientProvider).dio.get('/notifications'),
      builder: (context, snap) {
        if (!snap.hasData) {
          return const Center(child: Padding(padding: EdgeInsets.all(24), child: Text('Connect to network to load live notifications.')));
        }
        final list = (snap.data!.data['data'] as List<dynamic>?) ?? [];
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: list.length,
          itemBuilder: (_, i) {
            final n = list[i];
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: const Icon(Icons.notifications_active_outlined, color: AppTheme.primaryBlue),
                title: Text('${n['title']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${n['message']}'),
              ),
            );
          },
        );
      },
    );
  }
}
