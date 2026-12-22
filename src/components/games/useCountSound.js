import { useEffect, useRef } from 'react';

// 効果音 for the games: plays play() each time count goes up (never on the first render), e.g. the
// number of right answers or mistakes. A count that goes down (a new board) only resets it.
export function useCountSound(count, play) {
  const last = useRef(count);
  useEffect(() => {
    if (count > last.current) play();
    last.current = count;
  }, [count, play]);
}
