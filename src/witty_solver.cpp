#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <iostream>
#include <numeric>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;
using Board = array<unsigned char,9>;
using Inv = array<unsigned char,3>;
constexpr Inv INITIAL={3,3,2};
enum class BlockedRule { Count, Pass };
BlockedRule blocked_rule=BlockedRule::Count;
const int lines[8][3]={{0,1,2},{3,4,5},{6,7,8},{0,3,6},{1,4,7},{2,5,8},{0,4,8},{2,4,6}};
array<array<int,9>,8> transforms;
unordered_map<uint64_t,int8_t> memo;
long long calls=0;
bool won(const Board& b) {
  for (auto &l:lines) if (b[l[0]]>0&&b[l[0]]<=3&&b[l[1]]>0&&b[l[1]]<=3&&b[l[2]]>0&&b[l[2]]<=3) return true;
  return false;
}
Board flip(Board b) {for(auto &v:b) if(v) v=v<=3?v+3:v-3; return b;}
uint64_t key(const Board& b,const Inv&a,const Inv&o) {
  uint64_t k=UINT64_MAX;
  for(auto &t:transforms){uint64_t z=0; for(int j:t)z=z*7+b[j]; k=min(k,z);}
  for(auto n:a)k=k*4+n;
  for(auto n:o)k=k*4+n;
  return k*2+(blocked_rule==BlockedRule::Pass);
}
struct Move{int cell,size,score;};
vector<Move> moves(const Board&b,const Inv&a,const Inv&o){
  vector<Move> out;
  if(won(b)||won(flip(b)))return out;
  const bool first=a==INITIAL&&o==INITIAL&&all_of(b.begin(),b.end(),[](int v){return v==0;});
  for(int s=3;s>=1;--s)if(a[s-1])for(int i=0;i<9;++i){
    if(first&&i==4&&s==3)continue;
    if(b[i]&&(b[i]<=3||b[i]-3>=s))continue;
    int sc=s*2+(i==4?3:((i%2==0)?1:0))+(b[i]?8:0);
    out.push_back({i,s,sc});
  }
  sort(out.begin(),out.end(),[](Move a,Move b){return a.score>b.score;});
  return out;
}
int visible_result(const Board&b){
  int diff=0;for(int v:b)if(v)diff+=v<=3?1:-1;
  return diff>0?1:diff<0?-1:0;
}
int solve(const Board&b,const Inv&a,const Inv&o){
  ++calls;
  auto k=key(b,a,o);auto it=memo.find(k);if(it!=memo.end())return it->second;
  if(won(b))return memo[k]=1;
  if(won(flip(b)))return memo[k]=-1;
  auto ms=moves(b,a,o);
  for(auto m:ms){Board nb=b;nb[m.cell]=m.size;if(won(nb))return memo[k]=1;}
  if(ms.empty()){
    // Current ROOC community guide: blocked player ends the game by count.
    // Optional historical interpretation: pass until both players are blocked.
    if(blocked_rule==BlockedRule::Pass&&!moves(flip(b),o,a).empty())
      return memo[k]=-solve(flip(b),o,a);
    return memo[k]=visible_result(b);
  }
  int best=-1;
  for(auto m:ms){Board nb=b;nb[m.cell]=m.size;Inv na=a;--na[m.size-1];
    int val=-solve(flip(nb),o,na);best=max(best,val);if(best==1)break;
  }
  return memo[k]=best;
}
Board parse_board(const string&input){
  if(input.size()!=9)throw invalid_argument("board must contain exactly 9 digits (0..6)");
  Board b={};
  for(int i=0;i<9;++i){
    if(input[i]<'0'||input[i]>'6')throw invalid_argument("board digits must be 0..6");
    b[i]=input[i]-'0';
  }
  return b;
}
Inv parse_inventory(const string&input){
  if(input.size()!=3)throw invalid_argument("inventory must contain S, M, L counts, e.g. 332");
  Inv inv={};
  for(int i=0;i<3;++i){
    if(input[i]<'0'||input[i]>'0'+INITIAL[i])throw invalid_argument("inventory exceeds 3 small, 3 medium, 2 large");
    inv[i]=input[i]-'0';
  }
  return inv;
}
void validate_position(const Board&b,const Inv&a,const Inv&o){
  const array<Inv,2> reserve={a,o};
  array<array<int,3>,2> used={},visible={};
  int occupied=0,capacity=0,used_total=0;
  for(int p=0;p<2;++p)for(int s=0;s<3;++s){
    used[p][s]=INITIAL[s]-reserve[p][s];used_total+=used[p][s];
  }
  for(int value:b)if(value){
    ++visible[(value-1)/3][(value-1)%3];++occupied;capacity+=(value-1)%3+1;
  }
  for(int p=0;p<2;++p){
    for(int s=0;s<3;++s)if(visible[p][s]>used[p][s])
      throw invalid_argument("visible pieces exceed pieces used from inventory");
    if(visible[p][2]!=used[p][2])throw invalid_argument("a used large piece cannot disappear or be covered");
    if(used[p][1]-visible[p][1]>used[1-p][2])
      throw invalid_argument("hidden medium pieces require opponent large pieces");
    if(used[p][0]-visible[p][0]>used[1-p][1]+used[1-p][2])
      throw invalid_argument("hidden small pieces require larger opponent pieces");
  }
  if((occupied==0&&used_total!=0)||used_total<occupied||used_total>capacity)
    throw invalid_argument("board and inventory cannot account for all used pieces");
  const int own_used=8-accumulate(a.begin(),a.end(),0);
  const int other_used=8-accumulate(o.begin(),o.end(),0);
  if(blocked_rule==BlockedRule::Count&&(own_used>other_used||other_used-own_used>1))
    throw invalid_argument("inventory counts do not match whose turn it is");
  if(used_total==1&&(b[4]==3||b[4]==6))
    throw invalid_argument("a large piece cannot open in the center");
  if(won(b)&&won(flip(b)))throw invalid_argument("both players cannot already have a winning line");
}
void usage(){
  cerr<<"usage: witty_solver [position BOARD OWN_SML OPP_SML | openings | count | opening_check | large_only_check] [--blocked=count|pass] [--json]"<<endl;
}
string json_string(const string&value){
  string out="\"";
  const char*hex="0123456789abcdef";
  for(unsigned char c:value){
    if(c=='\"'||c=='\\'){out+='\\';out+=c;}
    else if(c<32){out+="\\u00";out+=hex[c/16];out+=hex[c%16];}
    else out+=c;
  }
  return out+'\"';
}
void init(){
  for(int t=0;t<8;++t)for(int i=0;i<9;++i){int r=i/3,c=i%3;if(t>=4)c=2-c;for(int j=0;j<t%4;++j){int nr=c;c=2-r;r=nr;}transforms[t][i]=3*r+c;}
  memo.reserve(1000000);
}
int main(int argc,char**argv){
  bool json_output=false;
  for(int i=1;i<argc;++i)if(string(argv[i])=="--json")json_output=true;
  try{
  vector<string> args;
  for(int i=1;i<argc;++i){
    const string arg=argv[i];
    if(arg=="--blocked=count")blocked_rule=BlockedRule::Count;
    else if(arg=="--blocked=pass")blocked_rule=BlockedRule::Pass;
    else if(arg=="--json")continue;
    else if(arg.rfind("--",0)==0)throw invalid_argument("unknown option: "+arg);
    else args.push_back(arg);
  }
  init();Inv a=INITIAL,o=a;Board b={};
  const string command=args.empty()?"openings":args[0];
  if(command=="position"){
    if(args.size()!=4)throw invalid_argument("position requires board and two inventories");
    b=parse_board(args[1]);a=parse_inventory(args[2]);o=parse_inventory(args[3]);
    validate_position(b,a,o);
    const int value=solve(b,a,o);
    const auto choices=moves(b,a,o);
    const bool pass=choices.empty()&&!won(b)&&!won(flip(b))&&blocked_rule==BlockedRule::Pass&&!moves(flip(b),o,a).empty();
    if(json_output){
      const bool terminal=choices.empty()&&!pass;
      cout<<"{\"actorValue\":"<<value<<",\"terminal\":"<<(terminal?"true":"false")
          <<",\"forcedPass\":"<<(pass?"true":"false")<<",\"reason\":"
          <<(terminal?json_string(won(b)||won(flip(b))?"line":"count"):"null")<<",\"moves\":[";
      bool first=true;
      for(auto m:choices){Board nb=b;nb[m.cell]=m.size;Inv na=a;--na[m.size-1];
        if(!first)cout<<',';
        first=false;
        cout<<"{\"cell\":"<<m.cell+1<<",\"size\":"<<m.size<<",\"actorValue\":"
            <<(won(nb)?1:-solve(flip(nb),o,na))<<'}';
      }
      cout<<"]}"<<endl;return 0;
    }
    cout<<"position value "<<value<<endl;
    if(choices.empty()){
      cout<<(pass?"forced_pass yes":"terminal yes")<<endl;return 0;
    }
    for(auto m:choices){Board nb=b;nb[m.cell]=m.size;Inv na=a;--na[m.size-1];
      cout<<"cell "<<m.cell+1<<" size "<<m.size<<" value "<<(won(nb)?1:-solve(flip(nb),o,na))<<endl;
    }return 0;
  }
  if(json_output)throw invalid_argument("--json is supported by the position command");
  if(args.size()>1)throw invalid_argument("unexpected arguments");
  if(command=="opening_check"||command=="large_only_check"){
    b[0]=2;--a[1];Board ob=flip(b);
    int checked=0,failed=0;
    for(auto reply:moves(ob,o,a)){
      Board rb=ob;rb[reply.cell]=reply.size;Inv ro=o;--ro[reply.size-1];
      Board turn=flip(rb);Inv aa=a;
      Move plan=(turn[8]>=5?Move{4,3,0}:Move{8,2,0});
      turn[plan.cell]=plan.size;--aa[plan.size-1];
      if(command=="large_only_check")aa[0]=aa[1]=0;
      int value=won(turn)?1:-solve(flip(turn),ro,aa);
      ++checked;if(value!=1)++failed;
      cout<<"reply "<<reply.cell+1<<":"<<reply.size<<" plan "<<plan.cell+1<<":"<<plan.size<<" value "<<value<<endl;
    }
    cout<<"checked "<<checked<<" failed "<<failed<<endl;
    return command=="opening_check"&&failed?1:0;
  }
  if(command!="openings"&&command!="count")throw invalid_argument("unknown command: "+command);
  vector<Move> openings={{0,2,0},{4,2,0},{0,1,0},{4,1,0},{0,3,0},{1,2,0},{1,1,0},{1,3,0}};
  for(auto m:openings){Board nb=b;nb[m.cell]=m.size;Inv na=a;--na[m.size-1];
    auto start=chrono::steady_clock::now();int v=-solve(flip(nb),o,na);
    cout<<"opening "<<m.cell+1<<" size "<<m.size<<" value "<<v<<" states "<<memo.size()<<" calls "<<calls<<" seconds "<<chrono::duration<double>(chrono::steady_clock::now()-start).count()<<endl;
    if(m.cell==0&&m.size==2){
      cout<<"Second move options after M1, from second player's perspective:"<<endl;
      Board opp=flip(nb);
      for(auto reply:moves(opp,o,na)){Board rb=opp;rb[reply.cell]=reply.size;Inv ro=o;--ro[reply.size-1];
        int rv=-solve(flip(rb),na,ro);cout<<reply.cell+1<<":"<<reply.size<<"="<<rv<<" ";
      }cout<<endl;
    }
  }
  }catch(const invalid_argument&error){
    if(json_output)cout<<"{\"error\":{\"code\":\"INVALID_POSITION\",\"message\":"<<json_string(error.what())<<"}}"<<endl;
    else {cerr<<"error: "<<error.what()<<endl;usage();}
    return 2;
  }
}
