import 'package:file_picker/file_picker.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import '../network/api_client.dart';

class DeviceServices {
  static final ImagePicker _picker = ImagePicker();

  static Future<String?> pickImage({required bool fromCamera}) async {
    final xFile = await _picker.pickImage(
      source: fromCamera ? ImageSource.camera : ImageSource.gallery,
      imageQuality: 78,
    );
    return xFile?.path;
  }

  static Future<String?> pickDocument() async {
    final result = await FilePicker.platform.pickFiles(type: FileType.any);
    return result?.files.single.path;
  }

  static Future<Position?> getCurrentLocation() async {
    final enabled = await Geolocator.isLocationServiceEnabled();
    if (!enabled) return null;
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
      return null;
    }
    return Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high));
  }

  static Future<void> registerFcmToken(ApiClient api) async {
    try {
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission();
      final token = await messaging.getToken();
      if (token != null) {
        await api.dio.post('/notifications/devices', data: {'fcm_token': token, 'platform': 'android'});
      }
    } catch (_) {
      // Gracefully skip if Firebase is not yet configured in google-services.json
    }
  }
}
