import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Platform, type KeyboardEvent, type View } from "react-native";

/**
 * Computes the exact bottom padding needed so a bottom-docked sheet or form
 * stays completely above the soft keyboard on both Android and iOS, without
 * double-offsetting when Android adjustResize or a bottom TabBar is present.
 */
export function useKeyboardInset() {
  const containerRef = useRef<ComponentRef<typeof View> | null>(null);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const updateOverlap = useCallback((e: KeyboardEvent) => {
    const keyboardTop = e.endCoordinates?.screenY;
    const keyboardHeight = e.endCoordinates?.height ?? 0;
    setIsKeyboardVisible(keyboardHeight > 0);

    if (containerRef.current && typeof containerRef.current.measureInWindow === "function" && keyboardTop > 0) {
      containerRef.current.measureInWindow((_x: number, y: number, _w: number, height: number) => {
        if (height > 0) {
          const containerBottom = y + height;
          const overlap = Math.max(0, containerBottom - keyboardTop);
          setKeyboardOverlap(overlap);
        } else {
          setKeyboardOverlap(Platform.OS === "ios" ? keyboardHeight : 0);
        }
      });
    } else {
      setKeyboardOverlap(Platform.OS === "ios" ? keyboardHeight : 0);
    }
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, updateOverlap);
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      setKeyboardOverlap(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [updateOverlap]);

  return { containerRef, keyboardOverlap, isKeyboardVisible };
}
