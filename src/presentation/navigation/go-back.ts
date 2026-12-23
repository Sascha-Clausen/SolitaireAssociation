import { router } from 'expo-router';

/** Back goes to the previous screen, or to the start screen when this one was opened directly. */
export function goBack(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}
