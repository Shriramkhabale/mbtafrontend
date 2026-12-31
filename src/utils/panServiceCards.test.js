import { mergePanServiceCards, PAN_SERVICE_CARDS } from './panServiceCards';

test('merges saved card titles and images while retaining defaults for untouched cards', () => {
  const cards = mergePanServiceCards([
    { cardId: 'manual_new_pan', title: 'Updated PAN', imageUrl: 'https://assets.example/pan.jpg' },
    { cardId: 'epan_kyc', title: '  ', imageUrl: '' },
    { cardId: 'unknown', title: 'Ignored', imageUrl: 'https://assets.example/other.jpg' }
  ]);

  expect(cards.find(card => card.cardId === 'manual_new_pan')).toEqual({
    cardId: 'manual_new_pan',
    title: 'Updated PAN',
    imageUrl: 'https://assets.example/pan.jpg'
  });
  expect(cards.find(card => card.cardId === 'epan_kyc')).toEqual(
    PAN_SERVICE_CARDS.find(card => card.cardId === 'epan_kyc')
  );
  expect(cards).toHaveLength(PAN_SERVICE_CARDS.length);
});
