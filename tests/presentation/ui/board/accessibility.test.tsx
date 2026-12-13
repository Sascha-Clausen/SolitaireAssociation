import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import type { LevelSelectData } from '@/application/use-cases/load-level-select';
import { CardView } from '@/presentation/components/card-view';
import { DrawPile } from '@/presentation/components/draw-pile';
import { FeedbackBanner } from '@/presentation/components/feedback-banner';
import { Foundation } from '@/presentation/components/foundation';
import { FoundationSlotView } from '@/presentation/components/foundation-slot-view';
import { GameHeader } from '@/presentation/components/game-header';
import { Tableau } from '@/presentation/components/tableau';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { LevelSelectScreen } from '@/presentation/screens/level-select-screen';
import type {
  CardViewModel,
  FoundationSlotViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { selectLevelSelectViewModel } from '@/presentation/selectors/level-select-view-model';
import { cardId } from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const noop = () => undefined;

const WORD: CardViewModel = {
  id: cardId('word-flowers-tulip'),
  kind: 'word',
  label: 'Tulip',
  faceUp: true,
  selected: false,
  draggable: false,
  dragStackCardIds: [],
};

const COLUMN: TableauColumnViewModel = {
  columnIndex: 0,
  cards: [WORD],
  isEmpty: false,
  topCardId: WORD.id,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
};

const EMPTY_SLOT: FoundationSlotViewModel = {
  slotIndex: 0,
  isEmpty: true,
  categoryCardId: null,
  categoryId: null,
  categoryName: null,
  assignedCount: 0,
  requiredCount: 0,
  progressLabel: 'Empty',
  pulseKey: null,
  validDestination: false,
};

function renderDrawPile() {
  return render(
    <DrawPile
      remainingCount={6}
      canDraw
      canRecycle={false}
      cardWidth={60}
      cardHeight={84}
      onDraw={noop}
      onRecycle={noop}
    />,
  );
}

function renderHeader() {
  return render(
    <GameHeader
      levelName="First Bloom"
      movesRemaining={7}
      completedCategories={0}
      totalCategories={3}
      onMenuPress={noop}
      onBackPress={noop}
    />,
  );
}

describe('card labels and hints', () => {
  it('labels a word card as a word', async () => {
    await render(<CardView card={WORD} width={60} height={84} onPress={noop} />);

    expect(screen.getByLabelText('Tulip, word card')).toBeOnTheScreen();
  });

  it('labels a category card as a category', async () => {
    await render(
      <CardView
        card={{ ...WORD, kind: 'category', label: 'Flowers' }}
        width={60}
        height={84}
        onPress={noop}
      />,
    );

    expect(screen.getByLabelText('Flowers, category card')).toBeOnTheScreen();
  });

  it('reads the word count of a category card', async () => {
    await render(
      <CardView
        card={{
          ...WORD,
          kind: 'category',
          label: 'Flowers',
          wordCount: { current: 2, total: 5 },
        }}
        width={60}
        height={84}
        onPress={noop}
      />,
    );

    expect(screen.getByLabelText('Flowers, category card, 2 of 5 words')).toBeOnTheScreen();
  });

  it('labels a face-down card without revealing it', async () => {
    await render(<CardView card={{ ...WORD, faceUp: false }} width={60} height={84} />);

    expect(screen.getByLabelText('Face-down card')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/Tulip/)).toBeNull();
  });

  it('hints how to select a card', async () => {
    await render(<CardView card={WORD} width={60} height={84} onPress={noop} />);

    expect(screen.getByLabelText('Tulip, word card')).toHaveProp(
      'accessibilityHint',
      'Select this card, then tap a destination.',
    );
  });

  it('hints a move onto a valid destination column', async () => {
    await render(
      <TableauColumnView
        column={{ ...COLUMN, validDestination: true }}
        cardWidth={60}
        cardHeight={84}
        onCardPress={noop}
      />,
    );

    expect(screen.getByLabelText('Tulip, word card')).toHaveProp(
      'accessibilityHint',
      'Tap to move the selected card here.',
    );
  });
});

describe('foundation and pile accessibility', () => {
  it('labels and hints an empty destination slot', async () => {
    await render(
      <FoundationSlotView
        slot={{ ...EMPTY_SLOT, validDestination: true }}
        cardWidth={60}
        cardHeight={84}
        onPress={noop}
      />,
    );

    const slot = screen.getByTestId('foundation-slot-0');
    expect(slot).toHaveProp('accessibilityLabel', 'Empty foundation slot 1');
    expect(slot).toHaveProp('accessibilityHint', 'Tap to move the selected card here.');
  });

  it('invites activation on an empty slot without a selection', async () => {
    await render(<FoundationSlotView slot={EMPTY_SLOT} cardWidth={60} cardHeight={84} />);

    expect(screen.getByTestId('foundation-slot-0')).toHaveProp(
      'accessibilityHint',
      'Tap to activate this category.',
    );
  });

  it('announces the draw pile count', async () => {
    await renderDrawPile();

    const draw = screen.getByTestId('draw-pile-button');
    expect(draw).toHaveProp('accessibilityLabel', 'Draw, 6 cards left');
    expect(draw).toHaveProp('accessibilityHint', 'Draw one card.');
  });

  it('labels the empty draw pile as recycle when the waste can be recycled', async () => {
    await render(
      <DrawPile remainingCount={0} canDraw={false} canRecycle cardWidth={60} cardHeight={84} />,
    );

    const pile = screen.getByTestId('draw-pile-button');
    expect(pile).toHaveProp('accessibilityLabel', 'Recycle waste');
    expect(pile).toHaveProp(
      'accessibilityHint',
      'Turn the waste pile over to draw through it again.',
    );
    expect(pile).toHaveProp('accessibilityState', { disabled: false });
  });

  it('marks the draw pile disabled with no hint when both piles are empty', async () => {
    await render(
      <DrawPile
        remainingCount={0}
        canDraw={false}
        canRecycle={false}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const pile = screen.getByTestId('draw-pile-button');
    expect(pile).toHaveProp('accessibilityLabel', 'Draw, 0 cards left');
    expect(pile).not.toHaveProp('accessibilityHint');
    expect(pile).toHaveProp('accessibilityState', { disabled: true });
  });
});

describe('live regions and touch targets', () => {
  it('makes the move counter a live region', async () => {
    await renderHeader();

    const pill = screen.getByTestId('moves-pill');
    expect(pill).toHaveProp('accessibilityLabel', '7 moves remaining');
    expect(pill).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  it('announces feedback', async () => {
    await render(<FeedbackBanner feedback={{ message: 'Nope' }} />);

    expect(screen.getByTestId('feedback-banner')).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  // Live regions are Android-only; VoiceOver on iOS hears only explicit announcements.
  it('speaks each hint through the screen reader', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    // The React Native Jest setup shares one mock across tests.
    announce.mockClear();

    await render(<FeedbackBanner feedback={{ message: 'Rose does not belong to Pets.' }} />);

    expect(announce.mock.calls).toEqual([['Rose does not belong to Pets.']]);
    announce.mockRestore();
  });

  it('speaks nothing when the banner mounts without a hint', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    announce.mockClear();

    await render(<FeedbackBanner feedback={null} />);

    expect(announce.mock.calls).toEqual([]);
    announce.mockRestore();
  });

  it('gives header buttons a 44 pt touch target', async () => {
    await renderHeader();

    expect(screen.getByTestId('game-back-button')).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId('game-menu-button')).toHaveStyle({ width: 44, height: 44 });
  });

  it('gives level-select buttons a 44 pt touch target', async () => {
    const levelSelectData: LevelSelectData = {
      levels: [
        { id: 'level-001', name: 'First Bloom', categoryCount: 3, moves: 80, completed: false },
      ],
      completedLevelIds: [],
      totalCount: 1,
      completedCount: 0,
      continueLevelId: null,
      continueLevelName: null,
    };
    const props = {
      loading: false,
      onOpenLevel: noop,
      onContinue: noop,
      onHowToPlay: noop,
      onRetry: noop,
    };

    const errorView = await render(
      <TestSafeArea>
        <LevelSelectScreen viewModel={null} error="boom" {...props} />
      </TestSafeArea>,
    );
    expect(screen.getByTestId('level-select-retry')).toHaveStyle({ minHeight: 44 });
    await errorView.unmount();

    await render(
      <TestSafeArea>
        <LevelSelectScreen
          viewModel={selectLevelSelectViewModel(levelSelectData)}
          error={null}
          {...props}
        />
      </TestSafeArea>,
    );
    expect(screen.getByTestId('how-to-play-button')).toHaveStyle({ minHeight: 44 });
  });
});

describe('screen sizes', () => {
  it('scrolls the tableau horizontally', async () => {
    await render(<Tableau columns={[COLUMN]} cardWidth={60} cardHeight={84} />);

    expect(screen.getByTestId('tableau-scroll')).toHaveProp('horizontal', true);
  });

  it('scrolls the foundation horizontally', async () => {
    await render(
      <Foundation slots={[EMPTY_SLOT]} screenWidth={390} cardWidth={60} cardHeight={84} />,
    );

    expect(screen.getByTestId('foundation-scroll')).toHaveProp('horizontal', true);
  });
});
