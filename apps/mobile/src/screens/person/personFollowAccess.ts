/**
 * What a person-page follow press may do before it writes.
 * Already followed unfollows and ignores the tier.
 * Signed out asks for an account. An unknown tier sends the follow.
 * A known allowed tier follows. A known denial opens the gate and sends nothing.
 */
export function personFollowAccess(input: {
  isFollowed: boolean;
  isSignedIn: boolean;
  isTierKnown: boolean;
  followAllowed: boolean;
}): 'unfollow' | 'login' | 'wait' | 'follow' | 'membership' {
  if (input.isFollowed) {
    return 'unfollow';
  }
  if (!input.isSignedIn) {
    return 'login';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  return input.followAllowed ? 'follow' : 'membership';
}
