#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN
// Draws whole fingers on the screen, all of them at once: for each a list of [x, y, second], down at the first place, up at the last.
// Returns what went wrong, or nil. orientation: 1 upright, 3 turned to the left (UIInterfaceOrientation).
NSString *_Nonnull PDAble(void);
NSString *_Nullable PDFingers(NSArray<NSArray<NSArray<NSNumber *> *> *> *fingers, NSInteger orientation);
NS_ASSUME_NONNULL_END
