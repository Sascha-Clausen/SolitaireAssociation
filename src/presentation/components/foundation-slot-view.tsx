import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ViewRef } from '../drag/drag-context';
import { useDropZone } from '../drag/use-drop-zone';
import { largeCardScale } from '../layout/card-layout';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import type { CompleteAnimation, JoinAnimation } from '@/presentation/options/presentation-options';
import { cardRadius, useTheme } from '../themes';
import { CategoryCardView } from './category-card-view';
import { EmptyCardPlace } from './empty-card-place';
import { FadingCards } from './fading-cards';
import { useBoardEffects } from './board-effects-context';
import { useBoardPlaces, useJoinedRef } from './card-rects';
import { COMPLETE_ANIMATIONS, JOIN_ANIMATIONS } from './foundation-motion';
import { Settle } from './foundation-motion/settle';
import { SlotFlash } from './slot-flash';
import { SlotTargetRing } from './slot-target-ring';

export type FoundationSlotViewProps = {
  readonly slot: FoundationSlotViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onPress?: (slotIndex: number) => void;
  readonly testID?: string;
  /** The scroll view that clips this slot; drops outside it do not count. */
  readonly clipRef?: ViewRef;
  /** The Word joins category style (`docs/game-rules.md` §8.2). */
  readonly joinAnimation?: JoinAnimation;
  /** The Category completes style (`docs/game-rules.md` §8.3). */
  readonly completeAnimation?: CompleteAnimation;
  /** The completion animation with this key has ended (`docs/game-rules.md` §8.3). */
  readonly onCompletionDone?: (key: number) => void;
};

/**
 * One foundation slot, exactly one card in size. Empty slots invite a category card; active slots
 * show the category card with a progress badge. It renders data only and never validates an
 * assignment.
 */
export function FoundationSlotView({
  slot,
  cardWidth,
  cardHeight,
  onPress,
  testID,
  clipRef,
  joinAnimation = 'dip',
  completeAnimation = 'dip',
  onCompletionDone,
}: FoundationSlotViewProps) {
  const theme = useTheme();
  const dropRef = useDropZone(
    { kind: 'foundation', slotIndex: slot.slotIndex },
    {
      clipRef,
      legal: slot.validDestination,
    },
  );
  const places = useBoardPlaces();
  const slotRef = useJoinedRef(
    dropRef,
    places.registerPlace({ kind: 'slot', slotIndex: slot.slotIndex }),
  );
  const cardSize = { width: cardWidth, height: cardHeight };
  // The card on its way shows at the landing; until then the slot shows its empty place.
  const { hiddenSlots, refusal } = useBoardEffects();
  const waiting = hiddenSlots.has(slot.slotIndex);
  const flashKey = refusal?.slotIndex === slot.slotIndex ? refusal.id : null;
  const emptyPlace = (
    <EmptyCardPlace
      width={cardWidth}
      height={cardHeight}
      mark="+"
      markSize={Math.round(28 * largeCardScale(cardWidth))}
    />
  );

  if (slot.isEmpty) {
    const completing = slot.completing ?? null;
    const CompleteAnimationView = COMPLETE_ANIMATIONS[completeAnimation];
    // The Pressable always renders so the slot keeps one stable, node. A completing
    // category is only a look: the slot keeps the empty slot's press.
    return (
      <Pressable
        ref={slotRef}
        testID={testID ?? `foundation-slot-${slot.slotIndex}`}
        disabled={!onPress}
        onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
        style={cardSize}
      >
        {completing === null ? (
          emptyPlace
        ) : (
          <LandingPlace waiting={waiting} placeholder={emptyPlace}>
            <FadingCards region="other" placeholder={emptyPlace}>
              <CompleteAnimationView
                key={completing.key}
                playKey={completing.key}
                radius={cardRadius(cardWidth, theme)}
                playOnMount
                delayMs={completing.delayMs}
                onDone={() => onCompletionDone?.(completing.key)}
              >
                <CategoryCardView
                  label={completing.categoryName}
                  width={cardWidth}
                  height={cardHeight}
                  disabled
                  wordCount={{ current: completing.requiredCount, total: completing.requiredCount }}
                  wordCountUp={completing.countUp}
                />
              </CompleteAnimationView>
            </FadingCards>
          </LandingPlace>
        )}
      </Pressable>
    );
  }

  const JoinAnimationView = JOIN_ANIMATIONS[joinAnimation];
  return (
    <Pressable
      ref={slotRef}
      testID={testID ?? `foundation-slot-${slot.slotIndex}`}
      onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
      style={cardSize}
    >
      <LandingPlace waiting={waiting} placeholder={emptyPlace}>
        <FadingCards region="other" placeholder={emptyPlace}>
          <Settle playKey={slot.settle?.key ?? null} delayMs={slot.settle?.delayMs}>
            <JoinAnimationView
              delayMs={slot.pulseDelayMs}
              playKey={slot.pulseKey}
              radius={cardRadius(cardWidth, theme)}
            >
              <CategoryCardView
                testID={`foundation-category-${slot.slotIndex}`}
                label={slot.categoryName ?? ''}
                width={cardWidth}
                height={cardHeight}
                disabled
                wordCount={{ current: slot.assignedCount, total: slot.requiredCount }}
                wordCountPopKey={slot.pulseKey}
                wordCountUp={slot.countUp}
              />
            </JoinAnimationView>
          </Settle>
        </FadingCards>
      </LandingPlace>
      <SlotFlash
        playKey={flashKey}
        radius={cardRadius(cardWidth, theme)}
        testID={`foundation-slot-${slot.slotIndex}-flash`}
      />
      {slot.sendBackTarget ? (
        <SlotTargetRing
          radius={cardRadius(cardWidth, theme)}
          testID={`foundation-slot-${slot.slotIndex}-target`}
        />
      ) : null}
    </Pressable>
  );
}

/** Keeps its content mounted but invisible over the empty place while a card is on its way. */
function LandingPlace({
  waiting,
  placeholder,
  children,
}: {
  readonly waiting: boolean;
  readonly placeholder: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <>
      {waiting ? <View style={StyleSheet.absoluteFill}>{placeholder}</View> : null}
      <View style={{ opacity: waiting ? 0 : 1 }}>{children}</View>
    </>
  );
}
