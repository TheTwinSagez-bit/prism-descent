#import "Fingers.h"
#import <CoreGraphics/CoreGraphics.h>
#import <objc/runtime.h>
#include <stdlib.h>

// XCTest's public calls know taps and straight drags of one finger. What it draws those with can do more, several fingers and any
// path, but stands in none of its headers: declared here is only what is used, and it is looked for by name before it is.
@interface XCPointerEventPath : NSObject
- (instancetype)initForTouchAtPoint:(CGPoint)point offset:(double)offset;
- (void)moveToPoint:(CGPoint)point atOffset:(double)offset;
- (void)liftUpAtOffset:(double)offset;
@end
@interface XCSynthesizedEventRecord : NSObject
- (instancetype)initWithName:(NSString *)name interfaceOrientation:(long long)orientation;
- (void)addPointerEventPath:(id)path;
- (BOOL)synthesizeWithError:(NSError **)error;
@end
@protocol PDDevice
- (id)sharedDevice;
- (id)eventSynthesizer;
- (void)synthesizeEvent:(id)event completion:(void (^)(BOOL ok, NSError *error))done;
@end

// what a class can do, for the log, when a newer Xcode has changed it
static NSString *can(Class c) {
  NSMutableArray<NSString *> *names = [NSMutableArray array]; unsigned int n = 0; Method *m = c ? class_copyMethodList(c, &n) : NULL;
  for (unsigned int i = 0; i < n; i++) [names addObject:NSStringFromSelector(method_getName(m[i]))];
  free(m); return [NSString stringWithFormat:@"%@ can only: %@", c, [names componentsJoinedByString:@" "]];
}

NSString *PDAble(void) {
  id device = [(id)NSClassFromString(@"XCUIDevice") respondsToSelector:@selector(sharedDevice)] ? [(id)NSClassFromString(@"XCUIDevice") sharedDevice] : nil, drawer = [device respondsToSelector:@selector(eventSynthesizer)] ? [device eventSynthesizer] : nil;
  return [@[can(NSClassFromString(@"XCPointerEventPath")), can(NSClassFromString(@"XCSynthesizedEventRecord")), can([drawer class]), can([device class])] componentsJoinedByString:@"\n"];
}

NSString *PDFingers(NSArray<NSArray<NSArray<NSNumber *> *> *> *fingers, NSInteger orientation) {
  Class P = NSClassFromString(@"XCPointerEventPath"), R = NSClassFromString(@"XCSynthesizedEventRecord"), D = NSClassFromString(@"XCUIDevice");
  if (!P || !R || !D) return [NSString stringWithFormat:@"XCTest has no classes of these names: %@ %@ %@", P, R, D];
  if (![P instancesRespondToSelector:@selector(initForTouchAtPoint:offset:)] || ![P instancesRespondToSelector:@selector(moveToPoint:atOffset:)] || ![P instancesRespondToSelector:@selector(liftUpAtOffset:)]) return can(P);
  if (![R instancesRespondToSelector:@selector(initWithName:interfaceOrientation:)] || ![R instancesRespondToSelector:@selector(addPointerEventPath:)]) return can(R);
  XCSynthesizedEventRecord *record = [[R alloc] initWithName:@"fingers" interfaceOrientation:orientation]; double end = 0;
  for (NSArray<NSArray<NSNumber *> *> *finger in fingers) {
    XCPointerEventPath *path = nil; double t = 0;
    for (NSArray<NSNumber *> *place in finger) {
      CGPoint at = CGPointMake([place[0] doubleValue], [place[1] doubleValue]); t = [place[2] doubleValue];
      if (path) [path moveToPoint:at atOffset:t]; else path = [[P alloc] initForTouchAtPoint:at offset:t];
    }
    [path liftUpAtOffset:t + 0.01]; [record addPointerEventPath:path]; end = MAX(end, t);
  }
  id device = [(id)D respondsToSelector:@selector(sharedDevice)] ? [(id)D sharedDevice] : nil, drawer = [device respondsToSelector:@selector(eventSynthesizer)] ? [device eventSynthesizer] : nil;
  if ([drawer respondsToSelector:@selector(synthesizeEvent:completion:)]) {
    __block BOOL over = NO; __block NSString *why = nil;
    [drawer synthesizeEvent:record completion:^(BOOL ok, NSError *error) { if (!ok || error) why = error ? [error description] : @"refused"; over = YES; }];
    NSDate *limit = [NSDate dateWithTimeIntervalSinceNow:end + 40];
    while (!over && [limit timeIntervalSinceNow] > 0) [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.01]];
    return over ? why : @"no answer";
  }
  if ([record respondsToSelector:@selector(synthesizeWithError:)]) { NSError *error = nil; return [record synthesizeWithError:&error] ? nil : (error ? [error description] : @"refused"); }
  return [NSString stringWithFormat:@"no way to draw them: %@ | %@", can([drawer class]), can(R)];
}
