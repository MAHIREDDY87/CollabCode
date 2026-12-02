import { Link } from "react-router";
import { LANGUAGE_TO_FLAG } from "../constants";

//FriendCard — displays a friend's name and a button to open a chat.

const FriendCard = ({ friend }) => {
  return (
                   //className applies CSS classes to style the elements.
    <div className="card bg-base-200 hover:shadow-md transition-shadow">
      <div className="card-body p-4">
        {/* USER INFO */}
        <div className="flex items-center gap-3 mb-3">
          
          <h3 className="font-semibold truncate">{friend.name}</h3>
        </div>

        <Link to={`/chat/${friend._id}`} className="btn btn-outline w-full">
          Message
        </Link>

      </div>
    </div>
  );
};
export default FriendCard;

//getLanguageFlag() — returns a flag image for a given language, if a mapping exists.

export function getLanguageFlag(language) {
  if (!language) return null;

  const langLower = language.toLowerCase();
  const countryCode = LANGUAGE_TO_FLAG[langLower];

  if (countryCode) {
    return (
      <img
        src={`https://flagcdn.com/24x18/${countryCode}.png`}
        alt={`${langLower} flag`}
        className="h-3 mr-1 inline-block"
      />
    );
  }
  return null;
}
