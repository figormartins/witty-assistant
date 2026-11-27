#include "solver.hpp"
#include <chrono>
#include <iostream>
using namespace std;
using namespace witty;

void usage(){
  cerr<<"usage: witty_solver [position BOARD OWN_SML OPP_SML | openings | count | opening_check | large_only_check] [--blocked=count|pass] [--json]"<<endl;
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
      cout<<position_json(b,a,o)<<endl;return 0;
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
