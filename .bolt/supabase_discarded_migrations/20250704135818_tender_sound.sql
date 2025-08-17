/*
  # Create are_users_connected function

  1. New Function
    - `are_users_connected` - Check if two users are connected
    
  2. Security
    - Security definer function
    - Accessible to authenticated users
*/

-- Function to check if users are connected
CREATE OR REPLACE FUNCTION are_users_connected(user_id_1 uuid, user_id_2 uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM connections c1
    WHERE c1.follower_id = user_id_1 AND c1.following_id = user_id_2
      AND EXISTS (
        SELECT 1 FROM connections c2
        WHERE c2.follower_id = user_id_2 AND c2.following_id = user_id_1
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION are_users_connected(uuid, uuid) TO authenticated;