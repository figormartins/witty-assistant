#include "solver.hpp"

// ccall copies the returned string before the next request can replace it.
extern "C" const char* analyze_position(const char* board,const char* own,const char* opponent,int pass){
  static std::string output;
  try {
    if(pass!=0&&pass!=1)throw std::invalid_argument("unknown blocked rule");
    witty::blocked_rule=pass?witty::BlockedRule::Pass:witty::BlockedRule::Count;
    witty::init();
    const auto b=witty::parse_board(board);
    const auto a=witty::parse_inventory(own);
    const auto o=witty::parse_inventory(opponent);
    witty::validate_position(b,a,o);
    output=witty::position_json(b,a,o);
  } catch(const std::invalid_argument&error) {
    output="{\"error\":{\"code\":\"INVALID_POSITION\",\"message\":"+witty::json_string(error.what())+"}}";
  } catch(const std::exception&) {
    output="{\"error\":{\"code\":\"ENGINE_FAILURE\",\"message\":\"Analysis failed\"}}";
  }
  return output.c_str();
}
