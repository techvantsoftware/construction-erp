import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/login_screen.dart';
import 'features/dpr/dpr_screen.dart';
import 'features/field/field_actions_screens.dart';
import 'features/field/mobile_expansion_screens.dart';
import 'features/home/site_home_screen.dart';
import 'features/purchase/purchase_request_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: ConstructionErpApp()));
}

final _router = GoRouter(
  initialLocation: '/login',
  routes: [
    GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
    GoRoute(path: '/home', builder: (_, __) => const SiteHomeScreen()),
    GoRoute(path: '/dpr', builder: (_, __) => const DprScreen()),
    GoRoute(path: '/purchase-request', builder: (_, __) => const PurchaseRequestScreen()),
    GoRoute(path: '/grn', builder: (_, __) => const GrnTransferPlaceholderScreen(title: 'GRN Register', endpoint: '/purchase/grn')),
    GoRoute(path: '/transfer', builder: (_, __) => const GrnTransferPlaceholderScreen(title: 'Material Transfers', endpoint: '/inventory/transfers')),
    GoRoute(path: '/material-issue', builder: (_, __) => const MaterialIssueMobileScreen()),
    GoRoute(path: '/labour-attendance', builder: (_, __) => const LabourAttendanceMobileScreen()),
    GoRoute(path: '/expense-entry', builder: (_, __) => const ExpenseEntryMobileScreen()),
    GoRoute(path: '/machinery-reading', builder: (_, __) => const MachineryLogScreen(isFuel: false)),
    GoRoute(path: '/machinery-fuel', builder: (_, __) => const MachineryLogScreen(isFuel: true)),
    GoRoute(path: '/qr-scan', builder: (_, __) => const QrScannerScreen()),
    GoRoute(path: '/ai', builder: (_, __) => const MobileAiScreen()),
    GoRoute(path: '/profile', builder: (_, __) => const ProfileAndPasswordScreen()),
  ],
);

class ConstructionErpApp extends StatelessWidget {
  const ConstructionErpApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Construction ERP Mobile',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      routerConfig: _router,
    );
  }
}
