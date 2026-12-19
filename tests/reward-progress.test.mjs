import test from 'node:test';
import assert from 'node:assert/strict';
import { displayRewardPoints, pointsToCredits, rewardBadges, rewardMilestone } from '../lib/reward-progress.ts';
test('display conversion preserves existing balance rather than inventing or rounding credits',()=>{
 assert.equal(displayRewardPoints(3),300);assert.equal(displayRewardPoints(-1),0);assert.equal(pointsToCredits('300'),3);assert.equal(pointsToCredits('250'),null);assert.equal(pointsToCredits('1e3'),null);assert.equal(pointsToCredits('10001'),null);
});
test('unlocks visit badges only from verified counts and redemption badges only from completed canjes',()=>{
 assert.deepEqual(rewardBadges({visits:0,used:0}).filter(x=>x.achieved),[]);
 assert.deepEqual(rewardBadges({visits:5,used:1}).filter(x=>x.achieved).map(x=>x.id),['first-visit','explorer','first-redemption']);
 assert.equal(rewardMilestone({visits:5,used:1})?.id,'regular');
});
