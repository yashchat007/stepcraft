import type { Preset } from './types.js';

export const PRESETS: Preset[] = [
  {
    id: 'two-sum',
    name: 'Two Sum (Two Pointers)',
    shortName: 'Two Sum',
    category: 'Two Pointers',
    description: 'Converging left & right pointers on a sorted array to find a pair summing to target.',
    input: 'nums = [2, 5, 7, 11, 15, 19, 23]\ntarget = 26',
    inputHint: 'nums = [sorted integers], target = integer',
    code: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        int left = 0;
        int right = nums.size() - 1;

        while (left < right) {
            int sum = nums[left] + nums[right];
            if (sum == target) {
                return {left, right};
            } else if (sum < target) {
                left++;
            } else {
                right--;
            }
        }
        return {-1, -1};
    }
};`,
  },
  {
    id: 'binary-search',
    name: 'Binary Search',
    shortName: 'Binary Search',
    category: 'Divide & Conquer',
    description: 'Classic logarithmic search narrowing the [low, high] interval around mid.',
    input: 'nums = [-4, 0, 3, 7, 12, 18, 25, 31, 42, 56]\ntarget = 31',
    inputHint: 'nums = [sorted integers], target = integer',
    code: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int low = 0;
        int high = nums.size() - 1;

        while (low <= high) {
            int mid = low + (high - low) / 2;
            if (nums[mid] == target) {
                return mid;
            } else if (nums[mid] < target) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return -1;
    }
};`,
  },
  {
    id: 'turbulent-subarray',
    name: 'Longest Turbulent Subarray',
    shortName: 'Turbulent Subarray',
    category: 'Sliding Window',
    description: 'Dynamic sliding window tracking alternating < and > comparison signs.',
    input: 'arr = [9, 4, 2, 10, 7, 8, 8, 1, 9]',
    inputHint: 'arr = [integers]',
    code: `class Solution {
public:
    int maxTurbulenceSize(vector<int>& arr) {
        int n = arr.size();
        if (n < 2) return n;

        int left = 0;
        int ans = 1;
        int prevCmp = 0;

        for (int right = 1; right < n; right++) {
            int curCmp = 0;
            if (arr[right - 1] < arr[right]) curCmp = 1;
            else if (arr[right - 1] > arr[right]) curCmp = -1;

            if (curCmp == 0) {
                left = right;
            } else if (prevCmp != 0 && curCmp == prevCmp) {
                left = right - 1;
            }

            int winLen = right - left + 1;
            if (winLen > ans) {
                ans = winLen;
            }
            prevCmp = curCmp;
        }
        return ans;
    }
};`,
  },
  {
    id: 'grid-dp',
    name: '2D Grid DP (Min Path Sum)',
    shortName: '2D Grid DP',
    category: 'Dynamic Programming',
    description: 'Bottom-up 2D dynamic programming table computing the minimum cost path across a grid.',
    input: 'grid = [[1, 3, 1, 5], [1, 5, 1, 2], [4, 2, 1, 1], [3, 1, 2, 1]]',
    inputHint: 'grid = [[row0], [row1], ...]',
    code: `class Solution {
public:
    int minPathSum(vector<vector<int>>& grid) {
        int m = grid.size();
        int n = grid[0].size();
        vector<vector<int>> dp(m, vector<int>(n, 0));

        dp[0][0] = grid[0][0];
        for (int j = 1; j < n; j++) {
            dp[0][j] = dp[0][j - 1] + grid[0][j];
        }
        for (int i = 1; i < m; i++) {
            dp[i][0] = dp[i - 1][0] + grid[i][0];
        }

        for (int i = 1; i < m; i++) {
            for (int j = 1; j < n; j++) {
                dp[i][j] = grid[i][j] + min(dp[i - 1][j], dp[i][j - 1]);
            }
        }
        return dp[m - 1][n - 1];
    }
};`,
  },
];
