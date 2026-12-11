import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Plus, Leaf, Flame } from 'lucide-react';
import { menuApi, menuMgmtApi } from '@/api';
import { useDiningHall } from '@/hooks/useDiningHall';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';
import { MEAL_LABELS } from '@/utils';
import { UtensilsCrossed } from 'lucide-react';

export default function MenuManagementPage() {
  const queryClient = useQueryClient();
  const { data: diningHall, isLoading: hallLoading } = useDiningHall();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [eventName, setEventName] = useState('');
  const [addingMealId, setAddingMealId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishSpecial, setDishSpecial] = useState(false);
  const [dishCalories, setDishCalories] = useState('');

  const { data: menu, isLoading } = useQuery({
    queryKey: ['menu', diningHall?.id, selectedDate],
    queryFn: () => menuApi.getMenu(diningHall!.id, selectedDate).then((r) => r.data.data),
    enabled: !!diningHall?.id,
    retry: false,
  });

  const createMenu = useMutation({
    mutationFn: () => menuMgmtApi.create({ diningHallId: diningHall!.id, menuDate: selectedDate }),
    onSuccess: () => {
      toast.success('Menu created');
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create menu'),
  });

  const publishMenu = useMutation({
    mutationFn: (id: string) => menuMgmtApi.publish(id),
    onSuccess: () => {
      toast.success('Menu published! Students notified.');
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to publish menu'),
  });

  const createSpecial = useMutation({
    mutationFn: () =>
      menuMgmtApi.createSpecialEvent({
        diningHallId: diningHall!.id,
        menuDate: selectedDate,
        eventName,
        meals: [
          { mealType: 'LUNCH', dishes: [{ name: 'Biryani', isVegetarian: false }, { name: 'Raita', isVegetarian: true }] },
          { mealType: 'DINNER', dishes: [{ name: 'Gulab Jamun', isVegetarian: true, isSpecial: true }] },
        ],
      }),
    onSuccess: () => {
      toast.success('Special event menu created');
      setEventName('');
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create special menu'),
  });

  const addDishMutation = useMutation({
    mutationFn: ({ mealId }: { mealId: string }) =>
      menuMgmtApi.addDish(mealId, {
        name: dishName.trim(),
        isVegetarian: dishVeg,
        isSpecial: dishSpecial,
        calories: dishCalories ? Number(dishCalories) : undefined,
      }),
    onSuccess: () => {
      toast.success('Dish added');
      setDishName('');
      setDishCalories('');
      setAddingMealId(null);
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to add dish'),
  });

  const toggleAvailability = useMutation({
    mutationFn: ({ mealId, isAvailable }: { mealId: string; isAvailable: boolean }) =>
      menuMgmtApi.updateMealAvailability(mealId, isAvailable),
    onSuccess: () => {
      toast.success('Meal availability updated');
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update availability'),
  });

  if (hallLoading) return <Skeleton className="h-64" />;

  if (!diningHall) {
    return (
      <EmptyState
        icon={UtensilsCrossed}
        title="No dining hall found"
        description="Link a dining hall to your account or college to manage menus."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Menu Management</h2>
          <p className="text-muted-foreground">{diningHall.name} · {selectedDate}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="menu-date-picker" className="text-sm font-medium">Date:</label>
          <input
            id="menu-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          />
        </div>
      </div>

      {!isLoading && (
        <div className="flex flex-wrap gap-3">
          {!menu && (
            <Button onClick={() => createMenu.mutate()} disabled={createMenu.isPending}>
              {createMenu.isPending ? 'Creating...' : "Create Today's Menu"}
            </Button>
          )}
          {menu && menu.status !== 'PUBLISHED' && (
            <Button onClick={() => publishMenu.mutate(menu.id)} disabled={publishMenu.isPending}>
              {publishMenu.isPending ? 'Publishing...' : 'Publish Menu'}
            </Button>
          )}
        </div>
      )}

      {!isLoading && !menu && (
        <Card>
          <CardHeader><CardTitle className="text-base">Festival / Special Event Menu</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Input
              id="eventName"
              placeholder="Event name (e.g. Diwali Special)"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className="max-w-xs"
            />
            <Button
              variant="outline"
              onClick={() => createSpecial.mutate()}
              disabled={!eventName.trim() || createSpecial.isPending}
            >
              {createSpecial.isPending ? 'Creating...' : 'Create Special Menu'}
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading && <Skeleton className="h-48" />}

      {menu && (
        <div className="space-y-3">
          <Badge variant={menu.status === 'PUBLISHED' ? 'success' : 'secondary'}>{menu.status}</Badge>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {menu.meals.map((meal) => (
              <Card key={meal.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">{MEAL_LABELS[meal.mealType]}</CardTitle>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={meal.isAvailable ? 'outline' : 'secondary'}
                        onClick={() => toggleAvailability.mutate({ mealId: meal.id, isAvailable: !meal.isAvailable })}
                      >
                        {meal.isAvailable ? 'Available' : 'Unavailable'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setAddingMealId(addingMealId === meal.id ? null : meal.id)}
                      >
                        <Plus className="h-4 w-4" /> Add Dish
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="text-sm space-y-1.5">
                    {meal.dishes.map((d) => (
                      <li key={d.id} className="flex items-center gap-2">
                        {d.isVegetarian ? <Leaf className="h-3.5 w-3.5 text-green-500" /> : <Flame className="h-3.5 w-3.5 text-red-500" />}
                        <span>{d.name}</span>
                        {d.isSpecial && <Badge variant="outline" className="text-[10px]">Special</Badge>}
                        {d.calories && <span className="text-xs text-muted-foreground">{d.calories} cal</span>}
                      </li>
                    ))}
                    {meal.dishes.length === 0 && <li className="text-muted-foreground">No dishes added yet</li>}
                  </ul>

                  {addingMealId === meal.id && (
                    <div className="pt-2 border-t border-border space-y-2">
                      <Input
                        id={`dish-name-${meal.id}`}
                        placeholder="Dish name"
                        value={dishName}
                        onChange={(e) => setDishName(e.target.value)}
                      />
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={dishVeg} onChange={(e) => setDishVeg(e.target.checked)} />
                          Vegetarian
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={dishSpecial} onChange={(e) => setDishSpecial(e.target.checked)} />
                          Special
                        </label>
                        <input
                          type="number"
                          placeholder="Calories"
                          value={dishCalories}
                          onChange={(e) => setDishCalories(e.target.value)}
                          className="w-24 h-8 rounded border border-input bg-background px-2 text-xs"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={!dishName.trim() || addDishMutation.isPending}
                          onClick={() => addDishMutation.mutate({ mealId: meal.id })}
                        >
                          Save Dish
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setAddingMealId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
