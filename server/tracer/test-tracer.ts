import assert from 'node:assert/strict';
import { PRESETS } from '../../shared/presets.js';
import { checkCompiler, executeTrace } from './executor.js';

async function runTests() {
  console.log('Checking g++ compiler...');
  const compiler = await checkCompiler();
  assert.equal(compiler.available, true, 'g++ should be available');
  console.log(`Compiler: ${compiler.version}`);

  // 1. Two Sum preset
  {
    const preset = PRESETS.find((p) => p.id === 'two-sum')!;
    const res = await executeTrace({ code: preset.code, input: preset.input });
    assert.equal(res.ok, true, `Two Sum failed: ${res.error?.message}`);
    assert.equal(res.mode, 'solution');
    assert.ok(res.steps.length > 5, 'Two Sum should produce multiple trace steps');
    assert.deepEqual(res.returnValue?.value, [2, 5], 'Two Sum should return [2, 5]');
    const hasRead1D = res.steps.some((s) => (s.access.reads1D.nums?.length ?? 0) > 0);
    assert.equal(hasRead1D, true, 'Two Sum should record reads1D on nums');
    console.log(`PASS [two-sum]: ${res.steps.length} steps, return=${JSON.stringify(res.returnValue?.value)}`);
  }

  // 2. Binary Search preset
  {
    const preset = PRESETS.find((p) => p.id === 'binary-search')!;
    const res = await executeTrace({ code: preset.code, input: preset.input });
    assert.equal(res.ok, true, `Binary Search failed: ${res.error?.message}`);
    assert.equal(res.returnValue?.value, 7, 'Binary Search should find target 31 at index 7');
    const hasRead1D = res.steps.some((s) => (s.access.reads1D.nums?.length ?? 0) > 0);
    assert.equal(hasRead1D, true, 'Binary Search should record reads1D on nums');
    console.log(`PASS [binary-search]: ${res.steps.length} steps, return=${res.returnValue?.value}`);
  }

  // 3. Longest Turbulent Subarray preset
  {
    const preset = PRESETS.find((p) => p.id === 'turbulent-subarray')!;
    const res = await executeTrace({ code: preset.code, input: preset.input });
    assert.equal(res.ok, true, `Turbulent Subarray failed: ${res.error?.message}`);
    assert.equal(res.returnValue?.value, 5, 'Longest Turbulent Subarray should return 5');
    assert.ok(res.steps.length >= 30, `Expected >= 30 steps for Turbulent Subarray, got ${res.steps.length}`);
    console.log(`PASS [turbulent-subarray]: ${res.steps.length} steps, return=${res.returnValue?.value}`);
  }

  // 4. 2D Grid DP preset
  {
    const preset = PRESETS.find((p) => p.id === 'grid-dp')!;
    const res = await executeTrace({ code: preset.code, input: preset.input });
    assert.equal(res.ok, true, `2D Grid DP failed: ${res.error?.message}`);
    assert.equal(res.returnValue?.value, 9, '2D Grid DP minPathSum should return 9');
    assert.ok(res.steps.length >= 25, `Expected >= 25 steps for 2D Grid DP, got ${res.steps.length}`);
    const hasReads2D = res.steps.some((s) => (s.access.reads2D.dp?.length ?? 0) > 0 || (s.access.reads2D.grid?.length ?? 0) > 0);
    const hasWrites2D = res.steps.some((s) => (s.access.writes2D.dp?.length ?? 0) > 0);
    assert.equal(hasReads2D, true, '2D Grid DP should record reads2D');
    assert.equal(hasWrites2D, true, '2D Grid DP should record writes2D on dp');
    console.log(`PASS [grid-dp]: ${res.steps.length} steps, return=${res.returnValue?.value}`);
  }

  // 5. Standalone int main() with cin, cout, long long, bool, string, vector<int>
  {
    const code = `#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long total = 0;
    bool ok = true;
    string label = "sum";
    vector<int> vals(n);
    for (int i = 0; i < n; i++) {
        cin >> vals[i];
        total += vals[i];
    }
    cout << label << "=" << total << "\\n";
    return 0;
}`;
    const res = await executeTrace({ code, input: '4\n10 20 30 40\n' });
    assert.equal(res.ok, true, `main() failed: ${res.error?.message}`);
    assert.equal(res.mode, 'main');
    assert.equal(res.stdout.trim(), 'sum=100');
    const lastStep = res.steps[res.steps.length - 1];
    const totalVar = lastStep.vars.find((v) => v.name === 'total');
    const okVar = lastStep.vars.find((v) => v.name === 'ok');
    const labelVar = lastStep.vars.find((v) => v.name === 'label');
    const valsVar = lastStep.vars.find((v) => v.name === 'vals');
    assert.equal(totalVar?.type, 'long long');
    assert.equal(totalVar?.value, 100);
    assert.equal(okVar?.type, 'bool');
    assert.equal(okVar?.value, true);
    assert.equal(labelVar?.type, 'string');
    assert.equal(labelVar?.value, 'sum');
    assert.deepEqual(valsVar?.value, [10, 20, 30, 40]);
    console.log(`PASS [standalone-main]: ${res.steps.length} steps, stdout="${res.stdout.trim()}"`);
  }

  // 6. Infinite loop step-limit protection
  {
    const code = `class Solution {
public:
    int loopForever(int x) {
        while (true) {
            x++;
        }
        return x;
    }
};`;
    const res = await executeTrace({ code, input: 'x = 0', maxSteps: 120 });
    assert.equal(res.ok, true, `Infinite loop failed unexpectedly: ${res.error?.message}`);
    assert.equal(res.truncated, true);
    assert.equal(res.truncatedReason, 'step_limit');
    assert.ok(res.steps.length <= 120, `Expected <= 120 steps, got ${res.steps.length}`);
    console.log(`PASS [infinite-loop-cap]: truncated at ${res.steps.length} steps (${res.truncatedReason})`);
  }

  // 7. Compile error mapped back to user line & stripped of internal instrumentation
  {
    const code = `class Solution {
public:
    int bad(int x) {
        int y = unknownSymbol + 1;
        return y;
    }
};`;
    const res = await executeTrace({ code, input: 'x = 1' });
    assert.equal(res.ok, false);
    assert.equal(res.error?.stage, 'compile');
    assert.equal(res.error?.line, 4, `Expected compile error on line 4, got ${res.error?.line}`);
    assert.ok(!res.error?.message.includes('__sc_step'), 'Error should not expose __sc_step');
    assert.ok(!res.error?.message.includes('.tmp'), 'Error should not expose .tmp path');
    console.log(`PASS [compile-error-mapping]: mapped error to line ${res.error?.line} ("${res.error?.message}")`);
  }

  // 8. lengthOfLongestSubstring (string + hash[256])
  {
    const code = `class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        vector<int> hash(256, -1);
        int l = 0, maxlen = 0;
        for (int r = 0; r < (int)s.size(); r++) {
            if (hash[s[r]] >= l) {
                l = hash[s[r]] + 1;
            }
            hash[s[r]] = r;
            int len = r - l + 1;
            if (len > maxlen) maxlen = len;
        }
        return maxlen;
    }
};`;
    const res = await executeTrace({ code, input: 's = "abcabcbb"' });
    assert.equal(res.ok, true, `lengthOfLongestSubstring failed: ${res.error?.message}`);
    assert.equal(res.returnValue?.value, 3);
    const hasStringRead = res.steps.some((st) => (st.access.reads1D.s?.length ?? 0) > 0);
    assert.equal(hasStringRead, true, 'Should record reads1D on string s');
    console.log(`PASS [longest-substring]: ${res.steps.length} steps, return=${res.returnValue?.value}`);
  }

  // 9. addTwoNumbers (ListNode* support)
  {
    const code = `class Solution {
public:
    ListNode* addTwoNumbers(ListNode* l1, ListNode* l2) {
        ListNode* dummy = new ListNode(0);
        ListNode* curr = dummy;
        int carry = 0;
        while (l1 != nullptr || l2 != nullptr || carry != 0) {
            int sum = carry;
            if (l1 != nullptr) { sum += l1->val; l1 = l1->next; }
            if (l2 != nullptr) { sum += l2->val; l2 = l2->next; }
            carry = sum / 10;
            curr->next = new ListNode(sum % 10);
            curr = curr->next;
        }
        return dummy->next;
    }
};`;
    const res = await executeTrace({ code, input: 'l1 = [2, 4, 3]\nl2 = [5, 6, 4]' });
    assert.equal(res.ok, true, `addTwoNumbers failed: ${res.error?.message}`);
    assert.equal(res.returnValue?.type, 'ListNode*');
    assert.deepEqual(res.returnValue?.value, [7, 0, 8]);
    console.log(`PASS [add-two-numbers]: ${res.steps.length} steps, return=${JSON.stringify(res.returnValue?.value)}`);
  }

  // 10. Safe input parsing (no uncaught stoi crash)
  {
    const code = `class Solution {
public:
    bool isPalindrome(int x) {
        return x >= 0;
    }
};`;
    const res = await executeTrace({ code, input: 'nums = [2, 5, 7]\ntarget = 9' });
    assert.equal(res.ok, false);
    assert.equal(res.error?.stage, 'input');
    assert.ok(res.error?.message.includes('Input mismatch'), `Unexpected message: ${res.error?.message}`);
    console.log(`PASS [safe-input-parse]: "${res.error?.message}"`);
  }

  console.log('\nAll Stepcraft tracer tests passed!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
