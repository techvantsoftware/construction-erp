import 'dart:convert';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../network/api_client.dart';
import '../storage/secure_storage_service.dart';
import 'local_db.dart';

class SyncState {
  final bool isOnline;
  final bool syncing;
  final int pendingCount;
  final DateTime? lastSyncAt;

  const SyncState({
    this.isOnline = true,
    this.syncing = false,
    this.pendingCount = 0,
    this.lastSyncAt,
  });

  SyncState copyWith({bool? isOnline, bool? syncing, int? pendingCount, DateTime? lastSyncAt}) {
    return SyncState(
      isOnline: isOnline ?? this.isOnline,
      syncing: syncing ?? this.syncing,
      pendingCount: pendingCount ?? this.pendingCount,
      lastSyncAt: lastSyncAt ?? this.lastSyncAt,
    );
  }
}

class SyncEngine extends StateNotifier<SyncState> {
  final ApiClient _api;
  final LocalDb _db;

  SyncEngine(this._api, this._db) : super(const SyncState()) {
    _init();
  }

  Future<void> _init() async {
    await refreshPendingCount();
    Connectivity().onConnectivityChanged.listen((results) async {
      final online = results.any((r) => r != ConnectivityResult.none);
      state = state.copyWith(isOnline: online);
      if (online) await syncNow();
    });
  }

  Future<void> refreshPendingCount() async {
    final pending = await _db.getPendingMutations();
    state = state.copyWith(pendingCount: pending.length);
  }

  Future<void> bootstrapMasterData() async {
    try {
      final resp = await _api.dio.get('/mobile/bootstrap');
      await _db.putCache('bootstrap', resp.data['data']);
    } catch (_) {
      // Offline fallback uses existing cache
    }
  }

  Future<void> syncNow() async {
    if (state.syncing) return;
    state = state.copyWith(syncing: true);
    try {
      final pending = await _db.getPendingMutations();
      if (pending.isNotEmpty) {
        final mutations = pending.map((row) {
          return {
            'client_mutation_id': row['client_mutation_id'],
            'entity_type': row['entity_type'],
            'payload': jsonDecode(row['payload_json'] as String),
          };
        }).toList();

        final resp = await _api.dio.post('/mobile/sync', data: {'mutations': mutations});
        final results = (resp.data['data']['results'] as List<dynamic>?) ?? [];

        for (final r in results) {
          if (r['status'] == 'processed') {
            final row = pending.firstWhere((m) => m['client_mutation_id'] == r['client_mutation_id']);
            final filePath = row['attachment_path'] as String?;
            if (filePath != null && filePath.isNotEmpty) {
              final form = FormData.fromMap({
                'file': await MultipartFile.fromFile(filePath),
                'module_key': row['entity_type'],
                'entity_id': r['server_entity_id'].toString(),
              });
              await _api.dio.post('/documents/upload', data: form);
            }
            await _db.markSynced(r['client_mutation_id']);
          }
        }
      }
      await bootstrapMasterData();
      await refreshPendingCount();
      state = state.copyWith(syncing: false, lastSyncAt: DateTime.now());
    } catch (_) {
      state = state.copyWith(syncing: false);
    }
  }
}

final secureStorageProvider = Provider((_) => SecureStorageService());
final localDbProvider = Provider((_) => LocalDb());
final apiClientProvider = Provider((ref) => ApiClient(ref.read(secureStorageProvider)));
final syncEngineProvider = StateNotifierProvider<SyncEngine, SyncState>(
  (ref) => SyncEngine(ref.read(apiClientProvider), ref.read(localDbProvider)),
);
