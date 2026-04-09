/**
 * ScrollView that automatically scrolls to top when the screen gains focus.
 * Use this for the main scroll container on screens where users expect to see
 * the top of the content when navigating to the page.
 */
import { useCallback, useRef } from 'react';
import { ScrollView, ScrollViewProps } from 'react-native';
import { useFocusEffect } from 'expo-router';

export function ScrollViewToTop(props: ScrollViewProps) {
  const scrollRef = useRef<ScrollView>(null);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  return <ScrollView ref={scrollRef} {...props} />;
}
