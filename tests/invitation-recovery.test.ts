import test from 'node:test';
import assert from 'node:assert/strict';
import { invitationToken, invitationError } from '../app/invite/accept/recovery';

const token = '75d18414-bd1a-4a54-85ad-729942fe1c00';
test('a single well-formed link is accepted; missing or ambiguous links are rejected', () => {
  assert.equal(invitationToken(token), token);
  for (const input of [undefined, 'wrong-link', [token, token], [token]]) {
    assert.equal(invitationToken(input), null);
  }
});
test('expired or consumed invitations ask for a replacement', () => {
  assert.match(invitationError({code:'P0001', message:'This invitation link is invalid, expired, or already used'}), /ask .* for a new/i);
});
test('wrong-account instructions explain how to retry with the intended email', () => {
  assert.match(invitationError({code:'P0001', message:'Sign in using the email address this invitation was sent to'}), /invited email/i);
});
test('verification and existing membership give distinct next steps', () => {
  assert.match(invitationError({code:'P0001', message:'Confirm your email address before accepting this invitation'}), /confirm your email/i);
  assert.match(invitationError({code:'P0001', message:'This account already belongs to a workspace. Use an account that has not joined another workspace'}), /already belongs/i);
});
test('unexpected failures are treated as retryable without surfacing database detail', () => {
  assert.match(invitationError({code:'42P01', message:'internal detail'}), /try again/i);
  assert.doesNotMatch(invitationError({code:'42P01', message:'internal detail'}), /internal detail/);
});

test('switching accounts signs out this browser before returning with the same invitation', async () => {
  const { switchInvitationAccount } = await import('../app/invite/accept/recovery');
  const actions: string[] = [];
  await switchInvitationAccount(token, async () => {
    actions.push('signed out');
    return {error:null};
  }, (path) => actions.push(path));
  assert.deepEqual(actions, ['signed out', '/?invite=' + token + '&mode=signin']);
});

test('a failed sign-out stays here rather than looping back into the same session', async () => {
  const { switchInvitationAccount } = await import('../app/invite/accept/recovery');
  await assert.rejects(() => switchInvitationAccount(token, async () => ({error:new Error('offline')}), () => assert.fail('must not redirect')), /offline/);
});

test('account recovery opens sign-in while fresh invitations still open signup', async () => {
  const { invitationEntry } = await import('../app/invite/accept/recovery');
  assert.deepEqual(invitationEntry(new URLSearchParams({ invite: token, mode: 'signin' })), { token, mode: 'signin' });
  assert.deepEqual(invitationEntry(new URLSearchParams({ invite: token })), { token, mode: 'signup' });
  assert.equal(invitationEntry(new URLSearchParams({ invite: 'bad', mode: 'signin' })), null);
});
