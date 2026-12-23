import { screen, waitFor, type userEvent } from '@testing-library/react-native';

/**
 * Ends the deal with the skip tap. Under Jest no view is ever measured, so a deal would otherwise
 * last until its time cap (`docs/game-rules.md` §12.9).
 */
export async function skipDeal(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await screen.findByTestId('deal-layer');
  await user.press(screen.getByTestId('table-shield'));
  await waitFor(() => {
    expect(screen.queryByTestId('deal-layer')).toBeNull();
    expect(screen.queryByTestId('table-shield')).toBeNull();
  });
}
