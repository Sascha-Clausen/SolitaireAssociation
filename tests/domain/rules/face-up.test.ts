import { withFaceUp } from '@/domain/rules/face-up';
import { cardId, categoryCardId, createEngineFixture } from '@tests/support/fixtures/engine';

describe('withFaceUp', () => {
  const { cards } = createEngineFixture().state;
  const [id, other] = Object.values(cards).map((card) => card.id);
  const { faceUp } = cards[id];

  it('turns one card over and leaves the others and the input alone', () => {
    const turned = withFaceUp(cards, id, !faceUp);

    expect(turned[id]).toEqual({ ...cards[id], faceUp: !faceUp });
    expect(turned[other]).toBe(cards[other]);
    expect(cards[id].faceUp).toBe(faceUp);
  });

  it('returns the same registry when nothing changes', () => {
    expect(withFaceUp(cards, id, faceUp)).toBe(cards);
    expect(withFaceUp(cards, cardId(categoryCardId('missing')), true)).toBe(cards);
  });
});
