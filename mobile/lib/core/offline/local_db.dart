import 'dart:convert';
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';

class LocalDb {
  static Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;
    final dbPath = join(await getDatabasesPath(), 'construction_erp_offline.db');
    _db = await openDatabase(
      dbPath,
      version: 1,
      onCreate: (db, _) async {
        await db.execute('''
          CREATE TABLE master_cache (
            cache_key TEXT PRIMARY KEY,
            json_data TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )
        ''');
        await db.execute('''
          CREATE TABLE sync_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_mutation_id TEXT NOT NULL UNIQUE,
            entity_type TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            attachment_path TEXT,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL
          )
        ''');
      },
    );
    return _db!;
  }

  Future<void> putCache(String key, dynamic data) async {
    final db = await database;
    await db.insert(
      'master_cache',
      {
        'cache_key': key,
        'json_data': jsonEncode(data),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<dynamic> getCache(String key) async {
    final db = await database;
    final rows = await db.query('master_cache', where: 'cache_key = ?', whereArgs: [key]);
    if (rows.isEmpty) return null;
    return jsonDecode(rows.first['json_data'] as String);
  }

  Future<void> enqueueMutation({
    required String clientMutationId,
    required String entityType,
    required Map<String, dynamic> payload,
    String? attachmentPath,
  }) async {
    final db = await database;
    await db.insert('sync_queue', {
      'client_mutation_id': clientMutationId,
      'entity_type': entityType,
      'payload_json': jsonEncode(payload),
      'attachment_path': attachmentPath,
      'status': 'pending',
      'created_at': DateTime.now().toIso8601String(),
    });
  }

  Future<List<Map<String, dynamic>>> getPendingMutations() async {
    final db = await database;
    return db.query('sync_queue', where: "status = 'pending'", orderBy: 'id ASC');
  }

  Future<void> markSynced(String clientMutationId) async {
    final db = await database;
    await db.delete('sync_queue', where: 'client_mutation_id = ?', whereArgs: [clientMutationId]);
  }
}
