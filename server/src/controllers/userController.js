import { User } from "../models/User.js";

export async function searchUsers(request, response) {
  const query = request.validatedQuery.q;
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const users = await User.find({
    _id: { $ne: request.user.id },
    $or: [
      { name: { $regex: escapedQuery, $options: "i" } },
      { email: { $regex: escapedQuery, $options: "i" } }
    ]
  })
    .select("name email avatar online lastSeen")
    .sort({ name: 1 })
    .limit(20)
    .lean();

  response.status(200).json({
    users: users.map(({ _id, name, email, avatar, online, lastSeen }) => ({
      id: _id.toString(),
      name,
      email,
      avatar,
      online,
      lastSeen
    }))
  });
}
