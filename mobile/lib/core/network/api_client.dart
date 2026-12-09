import 'package:dio/dio.dart';
import '../storage/secure_storage_service.dart';

class ApiClient {
  static const String defaultBaseUrl = String.fromEnvironment(
    'ERP_API_URL',
    defaultValue: 'https://api.yourdomain.com/api/v1',
  );

  final Dio dio;
  final SecureStorageService _storage;

  ApiClient(this._storage, {String baseUrl = defaultBaseUrl})
      : dio = Dio(BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 15),
          receiveTimeout: const Duration(seconds: 25),
          headers: {'Content-Type': 'application/json'},
        )) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.getAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (err, handler) async {
          if (err.response?.statusCode == 401 &&
              err.requestOptions.extra['retried'] != true) {
            final refresh = await _storage.getRefreshToken();
            if (refresh != null && refresh.isNotEmpty) {
              try {
                final refreshDio = Dio(BaseOptions(baseUrl: dio.options.baseUrl));
                final resp = await refreshDio.post('/auth/refresh', data: {'refreshToken': refresh});
                final data = resp.data['data'];
                await _storage.saveTokens(data['accessToken'], data['refreshToken']);
                err.requestOptions.extra['retried'] = true;
                err.requestOptions.headers['Authorization'] = 'Bearer ${data['accessToken']}';
                final retried = await dio.fetch(err.requestOptions);
                return handler.resolve(retried);
              } catch (_) {
                await _storage.clear();
              }
            }
          }
          handler.next(err);
        },
      ),
    );
  }
}
