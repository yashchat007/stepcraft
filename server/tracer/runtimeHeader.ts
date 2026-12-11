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

template <typename T>
inline string __sc_dump_val(const T&) {
    return "{\"type\":\"other\",\"value\":\"<object>\"}";
}

struct __SC_VarEntry {
    string name;
    const void* ptr;
    string (*dump)(const void*);
    int scopeDepth;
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

        // Deduplicate shadowed variables by keeping the innermost scope entry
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
            string dumped = v.dump(v.ptr);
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
    t.vars.push_back(__SC_VarEntry{
        string(name),
        static_cast<const void*>(&var),
        [](const void* p) -> string {
            return __sc_dump_val(*static_cast<const T*>(p));
        },
        t.depth
    });
}

// Overload for rvalue/const refs safely ignored if needed
template <typename T>
inline void __sc_reg(const char* name, const T& var) {
    auto& t = __SC_Tracer::instance();
    t.vars.push_back(__SC_VarEntry{
        string(name),
        static_cast<const void*>(&var),
        [](const void* p) -> string {
            return __sc_dump_val(*static_cast<const T*>(p));
        },
        t.depth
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

// ---------- Input Parsing Helpers for Solution Harness ----------

inline string __sc_trim(const string& s) {
    size_t a = 0;
    while (a < s.size() && isspace((unsigned char)s[a])) a++;
    size_t b = s.size();
    while (b > a && isspace((unsigned char)s[b - 1])) b--;
    return s.substr(a, b - a);
}

inline int __sc_parse_int(const string& raw) {
    string s = __sc_trim(raw);
    if (s.empty()) return 0;
    return stoi(s);
}

inline long long __sc_parse_ll(const string& raw) {
    string s = __sc_trim(raw);
    if (s.empty()) return 0;
    return stoll(s);
}

inline double __sc_parse_double(const string& raw) {
    string s = __sc_trim(raw);
    if (s.empty()) return 0.0;
    return stod(s);
}

inline bool __sc_parse_bool(const string& raw) {
    string s = __sc_trim(raw);
    if (s == "true" || s == "1" || s == "TRUE") return true;
    return false;
}

inline string __sc_parse_string(const string& raw) {
    string s = __sc_trim(raw);
    if (s.size() >= 2 && ((s.front() == '"' && s.back() == '"') || (s.front() == '\'' && s.back() == '\''))) {
        return s.substr(1, s.size() - 2);
    }
    return s;
}

inline vector<int> __sc_parse_vec_int(const string& raw) {
    vector<int> res;
    size_t i = 0;
    while (i < raw.size()) {
        if (raw[i] == '-' || raw[i] == '+' || isdigit((unsigned char)raw[i])) {
            size_t j = i + 1;
            while (j < raw.size() && isdigit((unsigned char)raw[j])) j++;
            if (j > i + (raw[i] == '-' || raw[i] == '+' ? 1 : 0)) {
                res.push_back(stoi(raw.substr(i, j - i)));
            }
            i = j;
        } else {
            i++;
        }
    }
    return res;
}

inline vector<long long> __sc_parse_vec_ll(const string& raw) {
    vector<long long> res;
    size_t i = 0;
    while (i < raw.size()) {
        if (raw[i] == '-' || raw[i] == '+' || isdigit((unsigned char)raw[i])) {
            size_t j = i + 1;
            while (j < raw.size() && isdigit((unsigned char)raw[j])) j++;
            if (j > i + (raw[i] == '-' || raw[i] == '+' ? 1 : 0)) {
                res.push_back(stoll(raw.substr(i, j - i)));
            }
            i = j;
        } else {
            i++;
        }
    }
    return res;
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
