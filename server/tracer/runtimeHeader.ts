export const RUNTIME_HPP = String.raw`#ifndef STEPCRAFT_RUNTIME_HPP
#define STEPCRAFT_RUNTIME_HPP

#include <algorithm>
#include <cctype>
#include <climits>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <deque>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
#include <map>
#include <numeric>
#include <queue>
#include <set>
#include <sstream>
#include <stack>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

using namespace std;

#ifndef STEPCRAFT_USER_LISTNODE
struct ListNode {
    int val;
    ListNode* next;
    ListNode() : val(0), next(nullptr) {}
    ListNode(int x) : val(x), next(nullptr) {}
    ListNode(int x, ListNode* next) : val(x), next(next) {}
};
#endif

#ifndef STEPCRAFT_USER_TREENODE
struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
    TreeNode() : val(0), left(nullptr), right(nullptr) {}
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
    TreeNode(int x, TreeNode* left, TreeNode* right) : val(x), left(left), right(right) {}
};
#endif

inline string __sc_json_escape(const string& s) {
    string out;
    out.reserve(s.size() + 8);
    for (unsigned char c : s) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    char buf[8];
                    snprintf(buf, sizeof(buf), "\\u%04x", (unsigned int)c);
                    out += buf;
                } else {
                    out += (char)c;
                }
        }
    }
    return out;
}

template <typename T>
inline string __sc_dump_val(const T& val);

inline string __sc_dump_val(const bool& v) {
    return string("{\"type\":\"bool\",\"value\":") + (v ? "true" : "false") + "}";
}

inline string __sc_dump_val(const char& v) {
    string s(1, v);
    return string("{\"type\":\"char\",\"value\":\"") + __sc_json_escape(s) + "\"}";
}

inline string __sc_dump_val(const int& v) {
    return string("{\"type\":\"int\",\"value\":") + to_string(v) + "}";
}

inline string __sc_dump_val(const short& v) {
    return string("{\"type\":\"int\",\"value\":") + to_string((int)v) + "}";
}

inline string __sc_dump_val(const unsigned int& v) {
    return string("{\"type\":\"int\",\"value\":") + to_string(v) + "}";
}

inline string __sc_dump_val(const long& v) {
    if (v >= -9007199254740991L && v <= 9007199254740991L) {
        return string("{\"type\":\"long long\",\"value\":") + to_string(v) + "}";
    }
    return string("{\"type\":\"long long\",\"value\":\"") + to_string(v) + "\"}";
}

inline string __sc_dump_val(const long long& v) {
    if (v >= -9007199254740991LL && v <= 9007199254740991LL) {
        return string("{\"type\":\"long long\",\"value\":") + to_string(v) + "}";
    }
    return string("{\"type\":\"long long\",\"value\":\"") + to_string(v) + "\"}";
}

inline string __sc_dump_val(const unsigned long long& v) {
    if (v <= 9007199254740991ULL) {
        return string("{\"type\":\"long long\",\"value\":") + to_string(v) + "}";
    }
    return string("{\"type\":\"long long\",\"value\":\"") + to_string(v) + "\"}";
}

inline string __sc_dump_val(const double& v) {
    if (std::isnan(v)) return "{\"type\":\"double\",\"value\":\"NaN\"}";
    if (std::isinf(v)) return string("{\"type\":\"double\",\"value\":\"") + (v < 0 ? "-Inf" : "Inf") + "\"}";
    ostringstream oss;
    oss << setprecision(10) << v;
    return string("{\"type\":\"double\",\"value\":") + oss.str() + "}";
}

inline string __sc_dump_val(const float& v) {
    return __sc_dump_val((double)v);
}

inline string __sc_dump_val(const string& v) {
    return string("{\"type\":\"string\",\"value\":\"") + __sc_json_escape(v) + "\"}";
}

inline string __sc_dump_val(const vector<int>& v) {
    string out = "{\"type\":\"vector<int>\",\"value\":[";
    size_t lim = min(v.size(), (size_t)256);
    for (size_t i = 0; i < lim; ++i) {
        if (i) out += ',';
        out += to_string(v[i]);
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const vector<long long>& v) {
    string out = "{\"type\":\"vector<long long>\",\"value\":[";
    size_t lim = min(v.size(), (size_t)256);
    for (size_t i = 0; i < lim; ++i) {
        if (i) out += ',';
        if (v[i] >= -9007199254740991LL && v[i] <= 9007199254740991LL) {
            out += to_string(v[i]);
        } else {
            out += "\"" + to_string(v[i]) + "\"";
        }
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const vector<bool>& v) {
    string out = "{\"type\":\"vector<bool>\",\"value\":[";
    size_t lim = min(v.size(), (size_t)256);
    for (size_t i = 0; i < lim; ++i) {
        if (i) out += ',';
        out += (v[i] ? "true" : "false");
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const vector<string>& v) {
    string out = "{\"type\":\"vector<string>\",\"value\":[";
    size_t lim = min(v.size(), (size_t)128);
    for (size_t i = 0; i < lim; ++i) {
        if (i) out += ',';
        out += "\"" + __sc_json_escape(v[i]) + "\"";
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const vector<vector<int>>& g) {
    string out = "{\"type\":\"vector<vector<int>>\",\"value\":[";
    size_t rlim = min(g.size(), (size_t)32);
    for (size_t r = 0; r < rlim; ++r) {
        if (r) out += ',';
        out += '[';
        size_t clim = min(g[r].size(), (size_t)32);
        for (size_t c = 0; c < clim; ++c) {
            if (c) out += ',';
            out += to_string(g[r][c]);
        }
        out += ']';
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const vector<vector<long long>>& g) {
    string out = "{\"type\":\"vector<vector<long long>>\",\"value\":[";
    size_t rlim = min(g.size(), (size_t)32);
    for (size_t r = 0; r < rlim; ++r) {
        if (r) out += ',';
        out += '[';
        size_t clim = min(g[r].size(), (size_t)32);
        for (size_t c = 0; c < clim; ++c) {
            if (c) out += ',';
            if (g[r][c] >= -9007199254740991LL && g[r][c] <= 9007199254740991LL) {
                out += to_string(g[r][c]);
            } else {
                out += "\"" + to_string(g[r][c]) + "\"";
            }
        }
        out += ']';
    }
    out += "]}";
    return out;
}

template <typename A, typename B>
inline string __sc_dump_val(const pair<A, B>& p) {
    return string("{\"type\":\"pair\",\"value\":[") + __sc_dump_val(p.first) + "," + __sc_dump_val(p.second) + "]}";
}

template <typename K, typename V>
inline string __sc_dump_val(const map<K, V>& m) {
    string out = "{\"type\":\"map\",\"value\":[";
    size_t count = 0;
    for (const auto& kv : m) {
        if (count >= 64) break;
        if (count++) out += ',';
        out += "[" + __sc_dump_val(kv.first) + "," + __sc_dump_val(kv.second) + "]";
    }
    out += "]}";
    return out;
}

template <typename K, typename V>
inline string __sc_dump_val(const unordered_map<K, V>& m) {
    string out = "{\"type\":\"map\",\"value\":[";
    size_t count = 0;
    for (const auto& kv : m) {
        if (count >= 64) break;
        if (count++) out += ',';
        out += "[" + __sc_dump_val(kv.first) + "," + __sc_dump_val(kv.second) + "]";
    }
    out += "]}";
    return out;
}

template <typename T>
inline string __sc_dump_val(const set<T>& s) {
    string out = "{\"type\":\"set\",\"value\":[";
    size_t count = 0;
    for (const auto& item : s) {
        if (count >= 64) break;
        if (count++) out += ',';
        out += __sc_dump_val(item);
    }
    out += "]}";
    return out;
}

template <typename T>
inline string __sc_dump_val(const unordered_set<T>& s) {
    string out = "{\"type\":\"set\",\"value\":[";
    size_t count = 0;
    for (const auto& item : s) {
        if (count >= 64) break;
        if (count++) out += ',';
        out += __sc_dump_val(item);
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(const ListNode* head) {
    string out = "{\"type\":\"ListNode*\",\"value\":[";
    unordered_set<const ListNode*> seen;
    size_t count = 0;
    const ListNode* cur = head;
    while (cur != nullptr && count < 64) {
        if (seen.count(cur)) break;
        seen.insert(cur);
        if (count++) out += ',';
        out += to_string(cur->val);
        cur = cur->next;
    }
    out += "]}";
    return out;
}

inline string __sc_dump_val(ListNode* head) {
    return __sc_dump_val(static_cast<const ListNode*>(head));
}

inline string __sc_ptr_id(const void* p) {
    if (!p) return "null";
    ostringstream oss;
    oss << "\"0x" << hex << reinterpret_cast<uintptr_t>(p) << "\"";
    return oss.str();
}

inline string __sc_dump_tree_with_active(const TreeNode* fullRoot, const TreeNode* activeNode) {
    const TreeNode* traverseRoot = fullRoot ? fullRoot : activeNode;
    string out = "{\"type\":\"TreeNode*\",\"value\":{\"rootId\":";
    out += __sc_ptr_id(traverseRoot);
    out += ",\"activeId\":";
    out += __sc_ptr_id(activeNode);
    out += ",\"nodes\":[";

    if (traverseRoot) {
        unordered_set<const TreeNode*> visited;
        queue<const TreeNode*> q;
        q.push(traverseRoot);
        visited.insert(traverseRoot);
        size_t count = 0;
        while (!q.empty() && count < 64) {
            const TreeNode* cur = q.front();
            q.pop();
            if (count++) out += ',';
            out += "{\"id\":" + __sc_ptr_id(cur)
                + ",\"val\":" + to_string(cur->val)
                + ",\"left\":" + __sc_ptr_id(cur->left)
                + ",\"right\":" + __sc_ptr_id(cur->right) + "}";
            if (cur->left && !visited.count(cur->left)) {
                visited.insert(cur->left);
                q.push(cur->left);
            }
            if (cur->right && !visited.count(cur->right)) {
                visited.insert(cur->right);
                q.push(cur->right);
            }
        }
    }
    out += "]}}";
    return out;
}

inline string __sc_dump_val(const TreeNode* root) {
    return __sc_dump_tree_with_active(root, root);
}

inline string __sc_dump_val(TreeNode* root) {
    return __sc_dump_tree_with_active(root, root);
}

template <typename T>
inline string __sc_dump_val(const T&) {
    return "{\"type\":\"other\",\"value\":\"<object>\"}";
}

struct __SC_VarEntry {
    string name;
    const void* ptr;
    string (*dump)(const void*);
    int scopeDepth;
    bool isTreePtr = false;
    const TreeNode* (*readTreePtr)(const void*) = nullptr;
};

struct __SC_Tracer {
    vector<__SC_VarEntry> vars;
    vector<string> fnStack;
    int depth = 0;
    int stepCount = 0;
    int maxSteps = 300;
    ofstream out;
    bool initialized = false;
    bool hasReturn = false;
    string returnJson;

    static __SC_Tracer& instance() {
        static __SC_Tracer t;
        return t;
    }

    void init() {
        if (initialized) return;
        initialized = true;
        const char* maxEnv = std::getenv("STEPCRAFT_MAX_STEPS");
        if (maxEnv && *maxEnv) {
            int parsed = std::atoi(maxEnv);
            if (parsed > 0) maxSteps = parsed;
        }
        const char* tracePath = std::getenv("STEPCRAFT_TRACE_FILE");
        if (tracePath && *tracePath) {
            out.open(tracePath, ios::out | ios::trunc);
        }
    }

    ~__SC_Tracer() {
        if (out.is_open()) {
            if (hasReturn) {
                out << "{\"__return\":" << returnJson << "}\n";
            }
            out.flush();
            out.close();
        }
    }

    void step(int line) {
        init();
        if (!out.is_open()) return;
        if (stepCount >= maxSteps) {
            out << "{\"__truncated\":true,\"reason\":\"step_limit\"}\n";
            if (hasReturn) {
                out << "{\"__return\":" << returnJson << "}\n";
            }
            out.flush();
            out.close();
            std::_Exit(0);
        }
        stepCount++;

        // Deduplicate shadowed variables by keeping the innermost scope entry,
        // while preserving the outermost TreeNode* root for recursive tree traversals
        unordered_map<string, const TreeNode*> outerTreeRoot;
        for (size_t i = 0; i < vars.size(); ++i) {
            if (vars[i].isTreePtr && vars[i].readTreePtr && outerTreeRoot.find(vars[i].name) == outerTreeRoot.end()) {
                const TreeNode* tp = vars[i].readTreePtr(vars[i].ptr);
                if (tp != nullptr) outerTreeRoot[vars[i].name] = tp;
            }
        }

        vector<int> activeIndices;
        unordered_map<string, int> seen;
        for (int i = (int)vars.size() - 1; i >= 0; --i) {
            if (seen.find(vars[i].name) == seen.end()) {
                seen[vars[i].name] = i;
                activeIndices.push_back(i);
            }
        }
        std::reverse(activeIndices.begin(), activeIndices.end());

        string fnName = fnStack.empty() ? "global" : fnStack.back();
        out << "{\"step\":" << stepCount
            << ",\"line\":" << line
            << ",\"fn\":\"" << __sc_json_escape(fnName) << "\""
            << ",\"vars\":[";
        for (size_t k = 0; k < activeIndices.size(); ++k) {
            const auto& v = vars[activeIndices[k]];
            string dumped;
            if (v.isTreePtr && v.readTreePtr) {
                const TreeNode* activeNode = v.readTreePtr(v.ptr);
                auto it = outerTreeRoot.find(v.name);
                const TreeNode* fullRoot = (it != outerTreeRoot.end()) ? it->second : activeNode;
                dumped = __sc_dump_tree_with_active(fullRoot, activeNode);
            } else {
                dumped = v.dump(v.ptr);
            }
            if (k) out << ',';
            // dumped starts with '{', inject "name":"..."
            out << "{\"name\":\"" << __sc_json_escape(v.name) << "\"," << dumped.substr(1);
        }
        out << "]}\n";
    }
};

struct __SC_Scope {
    size_t prevVarSize;
    bool isFn;

    __SC_Scope() : prevVarSize(__SC_Tracer::instance().vars.size()), isFn(false) {
        __SC_Tracer::instance().depth++;
    }

    explicit __SC_Scope(const char* fnName)
        : prevVarSize(__SC_Tracer::instance().vars.size()), isFn(true) {
        auto& t = __SC_Tracer::instance();
        t.depth++;
        t.fnStack.push_back(fnName);
    }

    ~__SC_Scope() {
        auto& t = __SC_Tracer::instance();
        if (t.vars.size() > prevVarSize) {
            t.vars.resize(prevVarSize);
        }
        t.depth--;
        if (isFn && !t.fnStack.empty()) {
            t.fnStack.pop_back();
        }
    }
};

template <typename T>
inline void __sc_reg(const char* name, T& var) {
    auto& t = __SC_Tracer::instance();
    using Decayed = typename std::decay<T>::type;
    constexpr bool isTree = std::is_same<Decayed, TreeNode*>::value || std::is_same<Decayed, const TreeNode*>::value;
    const TreeNode* (*reader)(const void*) = nullptr;
    if constexpr (isTree) {
        reader = [](const void* p) -> const TreeNode* {
            return *static_cast<const Decayed*>(p);
        };
    }
    t.vars.push_back(__SC_VarEntry{
        string(name),
        static_cast<const void*>(&var),
        [](const void* p) -> string {
            return __sc_dump_val(*static_cast<const T*>(p));
        },
        t.depth,
        isTree,
        reader
    });
}

// Overload for rvalue/const refs safely ignored if needed
template <typename T>
inline void __sc_reg(const char* name, const T& var) {
    auto& t = __SC_Tracer::instance();
    using Decayed = typename std::decay<T>::type;
    constexpr bool isTree = std::is_same<Decayed, TreeNode*>::value || std::is_same<Decayed, const TreeNode*>::value;
    const TreeNode* (*reader)(const void*) = nullptr;
    if constexpr (isTree) {
        reader = [](const void* p) -> const TreeNode* {
            return *static_cast<const Decayed*>(p);
        };
    }
    t.vars.push_back(__SC_VarEntry{
        string(name),
        static_cast<const void*>(&var),
        [](const void* p) -> string {
            return __sc_dump_val(*static_cast<const T*>(p));
        },
        t.depth,
        isTree,
        reader
    });
}

inline int __sc_step(int line) {
    __SC_Tracer::instance().step(line);
    return 1;
}

template <typename T>
inline T __sc_record_return(T val) {
    auto& t = __SC_Tracer::instance();
    t.init();
    t.hasReturn = true;
    t.returnJson = __sc_dump_val(val);
    return val;
}

inline void __sc_record_input_error(const string& msg) {
    auto& t = __SC_Tracer::instance();
    t.init();
    if (t.out.is_open()) {
        t.out << "{\"__input_error\":\"" << __sc_json_escape(msg) << "\"}\n";
        t.out.flush();
    }
}

struct __SC_InputError {
    string msg;
    explicit __SC_InputError(string m) : msg(std::move(m)) {}
};

// ---------- Input Parsing Helpers for Solution Harness ----------

inline string __sc_trim(const string& s) {
    size_t a = 0;
    while (a < s.size() && isspace((unsigned char)s[a])) a++;
    size_t b = s.size();
    while (b > a && isspace((unsigned char)s[b - 1])) b--;
    return s.substr(a, b - a);
}

inline string __sc_preview_raw(const string& raw) {
    string s = __sc_trim(raw);
    if (s.empty()) return "<empty>";
    if (s.size() > 28) return s.substr(0, 25) + "...";
    return s;
}

inline int __sc_parse_int(const string& raw, const string& paramName = "int") {
    string s = __sc_trim(raw);
    if (s.empty()) {
        throw __SC_InputError("Input mismatch: expected 'int " + paramName + "', got <empty> — click Input in the top bar to update test values.");
    }
    try {
        size_t pos = 0;
        int val = stoi(s, &pos);
        if (pos != s.size()) {
            throw __SC_InputError("Input mismatch: expected 'int " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
        }
        return val;
    } catch (const __SC_InputError&) {
        throw;
    } catch (...) {
        throw __SC_InputError("Input mismatch: expected 'int " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
    }
}

inline long long __sc_parse_ll(const string& raw, const string& paramName = "long long") {
    string s = __sc_trim(raw);
    if (s.empty()) {
        throw __SC_InputError("Input mismatch: expected 'long long " + paramName + "', got <empty> — click Input in the top bar to update test values.");
    }
    try {
        size_t pos = 0;
        long long val = stoll(s, &pos);
        if (pos != s.size()) {
            throw __SC_InputError("Input mismatch: expected 'long long " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
        }
        return val;
    } catch (const __SC_InputError&) {
        throw;
    } catch (...) {
        throw __SC_InputError("Input mismatch: expected 'long long " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
    }
}

inline double __sc_parse_double(const string& raw, const string& paramName = "double") {
    string s = __sc_trim(raw);
    if (s.empty()) {
        throw __SC_InputError("Input mismatch: expected 'double " + paramName + "', got <empty> — click Input in the top bar to update test values.");
    }
    try {
        size_t pos = 0;
        double val = stod(s, &pos);
        if (pos != s.size()) {
            throw __SC_InputError("Input mismatch: expected 'double " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
        }
        return val;
    } catch (const __SC_InputError&) {
        throw;
    } catch (...) {
        throw __SC_InputError("Input mismatch: expected 'double " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
    }
}

inline bool __sc_parse_bool(const string& raw, const string& paramName = "bool") {
    string s = __sc_trim(raw);
    if (s == "true" || s == "1" || s == "TRUE") return true;
    if (s == "false" || s == "0" || s == "FALSE") return false;
    throw __SC_InputError("Input mismatch: expected 'bool " + paramName + "', got '" + __sc_preview_raw(s) + "' — click Input in the top bar to update test values.");
}

inline string __sc_parse_string(const string& raw, const string& = "string") {
    string s = __sc_trim(raw);
    if (s.size() >= 2 && ((s.front() == '"' && s.back() == '"') || (s.front() == '\'' && s.back() == '\''))) {
        return s.substr(1, s.size() - 2);
    }
    return s;
}

inline vector<int> __sc_parse_vec_int(const string& raw, const string& paramName = "vector<int>") {
    vector<int> res;
    size_t i = 0;
    while (i < raw.size()) {
        if (raw[i] == '-' || raw[i] == '+' || isdigit((unsigned char)raw[i])) {
            size_t j = i + 1;
            while (j < raw.size() && isdigit((unsigned char)raw[j])) j++;
            if (j > i + (raw[i] == '-' || raw[i] == '+' ? 1 : 0)) {
                try {
                    res.push_back(stoi(raw.substr(i, j - i)));
                } catch (...) {
                    throw __SC_InputError("Input mismatch: invalid integer in 'vector<int> " + paramName + "' — click Input in the top bar to update test values.");
                }
            }
            i = j;
        } else {
            i++;
        }
    }
    return res;
}

inline vector<long long> __sc_parse_vec_ll(const string& raw, const string& paramName = "vector<long long>") {
    vector<long long> res;
    size_t i = 0;
    while (i < raw.size()) {
        if (raw[i] == '-' || raw[i] == '+' || isdigit((unsigned char)raw[i])) {
            size_t j = i + 1;
            while (j < raw.size() && isdigit((unsigned char)raw[j])) j++;
            if (j > i + (raw[i] == '-' || raw[i] == '+' ? 1 : 0)) {
                try {
                    res.push_back(stoll(raw.substr(i, j - i)));
                } catch (...) {
                    throw __SC_InputError("Input mismatch: invalid integer in 'vector<long long> " + paramName + "' — click Input in the top bar to update test values.");
                }
            }
            i = j;
        } else {
            i++;
        }
    }
    return res;
}

inline ListNode* __sc_parse_listnode(const string& raw, const string& paramName = "ListNode*") {
    vector<int> vals = __sc_parse_vec_int(raw, paramName);
    ListNode dummy(0);
    ListNode* tail = &dummy;
    for (int v : vals) {
        tail->next = new ListNode(v);
        tail = tail->next;
    }
    return dummy.next;
}

inline TreeNode* __sc_parse_treenode(const string& raw, const string& paramName = "TreeNode*") {
    string s = __sc_trim(raw);
    if (s.empty() || s == "[]" || s == "null") return nullptr;
    if (s.front() == '[' && s.back() == ']') {
        s = s.substr(1, s.size() - 2);
    }
    vector<string> tokens;
    size_t i = 0;
    while (i < s.size()) {
        size_t comma = s.find(',', i);
        string tok = __sc_trim(comma == string::npos ? s.substr(i) : s.substr(i, comma - i));
        if (!tok.empty()) tokens.push_back(tok);
        if (comma == string::npos) break;
        i = comma + 1;
    }
    if (tokens.empty() || tokens[0] == "null" || tokens[0] == "NULL") return nullptr;
    auto parseNodeVal = [&](const string& tok) -> int {
        try {
            size_t pos = 0;
            int v = stoi(tok, &pos);
            if (pos != tok.size()) throw 0;
            return v;
        } catch (...) {
            throw __SC_InputError("Input mismatch: invalid node value '" + tok + "' in 'TreeNode* " + paramName + "' — click Input in the top bar to update test values.");
        }
    };
    TreeNode* root = new TreeNode(parseNodeVal(tokens[0]));
    queue<TreeNode*> q;
    q.push(root);
    size_t idx = 1;
    while (!q.empty() && idx < tokens.size()) {
        TreeNode* cur = q.front();
        q.pop();
        if (idx < tokens.size()) {
            if (tokens[idx] != "null" && tokens[idx] != "NULL") {
                cur->left = new TreeNode(parseNodeVal(tokens[idx]));
                q.push(cur->left);
            }
            idx++;
        }
        if (idx < tokens.size()) {
            if (tokens[idx] != "null" && tokens[idx] != "NULL") {
                cur->right = new TreeNode(parseNodeVal(tokens[idx]));
                q.push(cur->right);
            }
            idx++;
        }
    }
    return root;
}

inline vector<string> __sc_parse_vec_str(const string& raw) {
    vector<string> res;
    string s = __sc_trim(raw);
    if (!s.empty() && s.front() == '[' && s.back() == ']') {
        s = s.substr(1, s.size() - 2);
    }
    size_t i = 0;
    while (i < s.size()) {
        while (i < s.size() && (isspace((unsigned char)s[i]) || s[i] == ',')) i++;
        if (i >= s.size()) break;
        if (s[i] == '"') {
            i++;
            string item;
            while (i < s.size() && s[i] != '"') {
                if (s[i] == '\\' && i + 1 < s.size()) {
                    item += s[i + 1];
                    i += 2;
                } else {
                    item += s[i++];
                }
            }
            if (i < s.size() && s[i] == '"') i++;
            res.push_back(item);
        } else {
            size_t j = i;
            while (j < s.size() && s[j] != ',') j++;
            res.push_back(__sc_trim(s.substr(i, j - i)));
            i = j;
        }
    }
    return res;
}

inline vector<vector<int>> __sc_parse_vec2d_int(const string& raw) {
    vector<vector<int>> res;
    string s = __sc_trim(raw);
    int depth = 0;
    size_t rowStart = string::npos;
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '[') {
            depth++;
            if (depth == 2) rowStart = i;
        } else if (s[i] == ']') {
            if (depth == 2 && rowStart != string::npos) {
                res.push_back(__sc_parse_vec_int(s.substr(rowStart, i - rowStart + 1)));
                rowStart = string::npos;
            }
            depth--;
        }
    }
    return res;
}

inline vector<vector<long long>> __sc_parse_vec2d_ll(const string& raw) {
    vector<vector<long long>> res;
    string s = __sc_trim(raw);
    int depth = 0;
    size_t rowStart = string::npos;
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '[') {
            depth++;
            if (depth == 2) rowStart = i;
        } else if (s[i] == ']') {
            if (depth == 2 && rowStart != string::npos) {
                res.push_back(__sc_parse_vec_ll(s.substr(rowStart, i - rowStart + 1)));
                rowStart = string::npos;
            }
            depth--;
        }
    }
    return res;
}

struct __SC_InputStore {
    unordered_map<string, string> named;
    vector<string> positional;

    void load() {
        const char* p = std::getenv("STEPCRAFT_INPUT_FILE");
        if (!p || !*p) return;
        ifstream fin(p);
        if (!fin.is_open()) return;
        string line;
        while (getline(fin, line)) {
            string t = __sc_trim(line);
            if (t.empty()) continue;
            size_t eq = t.find('=');
            if (eq != string::npos) {
                string key = __sc_trim(t.substr(0, eq));
                string val = __sc_trim(t.substr(eq + 1));
                bool validKey = !key.empty();
                for (char c : key) {
                    if (!isalnum((unsigned char)c) && c != '_') {
                        validKey = false;
                        break;
                    }
                }
                if (validKey) {
                    named[key] = val;
                    positional.push_back(val);
                    continue;
                }
            }
            positional.push_back(t);
        }
    }

    string get(const string& name, size_t idx) const {
        auto it = named.find(name);
        if (it != named.end()) return it->second;
        if (idx < positional.size()) return positional[idx];
        return "";
    }
};

#endif
`;
